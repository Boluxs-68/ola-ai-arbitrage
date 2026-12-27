#!/usr/bin/env bash
set -euo pipefail

# Simultaneous Multi-Chain Deployment Runner for BoluxsFlashArbitrageEngineV5
# Deploys to ALL 7 EVM chains in parallel using CREATE2 + private builder RPCs only.
# Defaults to dry-run simulation; pass --broadcast to submit signed transactions.

BROADCAST_FLAG=""
VERIFY_FLAG=""
if [[ "${1:-}" == "--broadcast" ]]; then
  BROADCAST_FLAG="--broadcast"
  VERIFY_FLAG="--verify"
fi

: "${PROTOCOL_FEE_RECIPIENT:?PROTOCOL_FEE_RECIPIENT is required}"
: "${DEPLOYER_PRIVATE_KEY:?DEPLOYER_PRIVATE_KEY is required}"

declare -A CHAIN_RPCS=(
  ["ethereum"]="${ETH_PRIVATE_BUILDER_RPC:-https://rpc.flashbots.net/fast}"
  ["arbitrum"]="${ARB_PRIVATE_BUILDER_RPC:-https://arb-builder.bloxroute.info}"
  ["optimism"]="${OP_PRIVATE_BUILDER_RPC:-https://op-private.flashbots.net}"
  ["base"]="${BASE_PRIVATE_BUILDER_RPC:-https://base-builder.titan.io}"
  ["polygon"]="${POLY_PRIVATE_BUILDER_RPC:-https://polygon-private.bloxroute.info}"
  ["avalanche"]="${AVAX_PRIVATE_BUILDER_RPC:-https://avax-private.edennetwork.io}"
  ["bsc"]="${BSC_PRIVATE_BUILDER_RPC:-https://bsc-private.bloxroute.info}"
)

mkdir -p ./deploy-logs
echo "[V5 Deploy] Launching parallel CREATE2 deployment across 7 EVM chains (mode: ${BROADCAST_FLAG:-DRY_RUN})..."

PIDS=()
for CHAIN in "${!CHAIN_RPCS[@]}"; do
  RPC_URL="${CHAIN_RPCS[$CHAIN]}"
  LOG_FILE="./deploy-logs/deploy-${CHAIN}.log"
  (
    echo "[$CHAIN] Starting via $RPC_URL"
    forge script DeployAllChainsV5.s.sol:DeployAllChainsV5 \
      --rpc-url "$RPC_URL" \
      --via-ir \
      --evm-version paris \
      ${BROADCAST_FLAG} \
      ${VERIFY_FLAG} \
      > "$LOG_FILE" 2>&1
    echo "[$CHAIN] SUCCESS -> $LOG_FILE"
  ) &
  PIDS+=($!)
done

FAILURES=0
for PID in "${PIDS[@]}"; do
  if ! wait "$PID"; then
    FAILURES=$((FAILURES + 1))
  fi
done

if [[ "$FAILURES" -gt 0 ]]; then
  echo "[V5 Deploy] Completed with ${FAILURES} chain failure(s). Inspect ./deploy-logs/*.log"
  exit 1
fi

echo "[V5 Deploy] All 7 EVM blockchains completed cleanly! Logs in ./deploy-logs/"

use anchor_lang::prelude::*;
use anchor_lang::solana_program::sysvar::instructions::{
    self, load_current_index_checked, load_instruction_at_checked,
};
use anchor_spl::token::{self, Token, TokenAccount, Transfer};

declare_id!("B1oxsFL4shArbV5So1anaProg111111111111111111");

/// User share of realized net profit (75.00%)
pub const USER_PAYOUT_BPS: u64 = 7_500;
/// Protocol treasury share of realized net profit (25.00%)
pub const PROTOCOL_FEE_BPS: u64 = 2_500;
pub const BPS_DENOMINATOR: u64 = 10_000;
/// Minimum mandated net arbitrage floor: 8 bps (0.08%)
pub const MIN_PROFIT_BPS: u64 = 8;
/// Maximum simultaneous flash-loan lenders per atomic transaction
pub const MAX_FLASH_PROVIDERS: usize = 4;
/// Maximum simultaneous trades settled per atomic batch transaction
pub const MAX_BATCH_TRADES: usize = 8;

#[program]
pub mod boluxs_flash_arb {
    use super::*;

    /// Initializes the global PDA configuration vault for Solana Mainnet-Beta.
    pub fn initialize_engine(
        ctx: Context<InitializeEngine>,
        protocol_fee_recipient: Pubkey,
        min_profit_bps: u64,
        approved_dex_programs: Vec<Pubkey>,
        approved_lender_programs: Vec<Pubkey>,
    ) -> Result<()> {
        require!(
            protocol_fee_recipient != Pubkey::default(),
            ArbError::ZeroAddress
        );
        require!(
            min_profit_bps >= MIN_PROFIT_BPS,
            ArbError::ProfitFloorTooLow
        );
        require!(
            approved_dex_programs.len() <= 16,
            ArbError::TooManyDexPrograms
        );
        require!(
            approved_lender_programs.len() <= 8,
            ArbError::TooManyLenderPrograms
        );

        let cfg = &mut ctx.accounts.config;
        cfg.authority = ctx.accounts.authority.key();
        cfg.pending_authority = Pubkey::default();
        cfg.protocol_fee_recipient = protocol_fee_recipient;
        cfg.paused = false;
        cfg.min_profit_bps = min_profit_bps;
        cfg.approved_dex_programs = approved_dex_programs;
        cfg.approved_lender_programs = approved_lender_programs;
        cfg.bump = ctx.bumps.config;
        Ok(())
    }

    /// Starts an atomic Solana single- or multi-provider syndicated flash-arbitrage batch.
    /// Verifies via Sysvar Instructions introspection that:
    ///   - All invoked DEX programs are allowlisted (Raydium CLMM, Orca, Meteora, Jupiter v6)
    ///   - All flash-loan lenders (Solend/Save, Kamino, Marginfi, Drift) are allowlisted
    ///   - `settle_flash_arbitrage` executes later in the exact same atomic transaction
    pub fn begin_syndicated_flash_arbitrage(
        ctx: Context<BeginFlashArbitrage>,
        lender_slices: Vec<FlashLenderSlice>,
        trade_count: u8,
        min_profit_bps: u64,
        expected_commit: [u8; 32],
        deadline_slot: u64,
    ) -> Result<()> {
        let cfg = &ctx.accounts.config;
        require!(!cfg.paused, ArbError::ContractPaused);
        require!(
            Clock::get()?.slot <= deadline_slot,
            ArbError::BundleExpired
        );
        require!(
            min_profit_bps >= cfg.min_profit_bps && min_profit_bps >= MIN_PROFIT_BPS,
            ArbError::ProfitBelow8Bps
        );
        require!(
            !lender_slices.is_empty() && lender_slices.len() <= MAX_FLASH_PROVIDERS,
            ArbError::InvalidSliceCount
        );
        require!(
            trade_count >= 1 && (trade_count as usize) <= MAX_BATCH_TRADES,
            ArbError::InvalidTradeCount
        );

        let mut total_loan_amount: u64 = 0;
        let mut total_expected_fees: u64 = 0;
        for slice in &lender_slices {
            require!(slice.amount > 0, ArbError::InvalidSliceAmount);
            require!(
                cfg.approved_lender_programs.contains(&slice.lender_program),
                ArbError::UnapprovedLenderProgram
            );
            total_loan_amount = total_loan_amount
                .checked_add(slice.amount)
                .ok_or(ArbError::MathOverflow)?;
            total_expected_fees = total_expected_fees
                .checked_add(slice.fee_amount)
                .ok_or(ArbError::MathOverflow)?;
        }

        let ix_sysvar = &ctx.accounts.instructions_sysvar;
        let current_idx = load_current_index_checked(ix_sysvar)?;
        let settle_disc = crate::instruction::SettleFlashArbitrage::DISCRIMINATOR;

        let mut found_atomic_settle = false;
        let mut idx = current_idx + 1;
        while let Ok(ix) = load_instruction_at_checked(idx as usize, ix_sysvar) {
            if ix.program_id == crate::ID && ix.data.len() >= 8 && ix.data[..8] == settle_disc {
                found_atomic_settle = true;
                break;
            }
            if ix.program_id != spl_token::ID
                && ix.program_id != crate::ID
                && !cfg.approved_dex_programs.contains(&ix.program_id)
                && !cfg.approved_lender_programs.contains(&ix.program_id)
            {
                return err!(ArbError::UnapprovedDexProgram);
            }
            idx += 1;
        }
        require!(found_atomic_settle, ArbError::MissingAtomicSettle);

        let session = &mut ctx.accounts.session;
        session.beneficiary = ctx.accounts.beneficiary.key();
        session.vault_token_account = ctx.accounts.vault_token_account.key();
        session.pre_balance = ctx.accounts.vault_token_account.amount;
        session.loan_amount = total_loan_amount;
        session.expected_fees = total_expected_fees;
        session.provider_count = lender_slices.len() as u8;
        session.trade_count = trade_count;
        session.min_profit_bps = min_profit_bps;
        session.expected_commit = expected_commit;
        session.active = true;
        Ok(())
    }

    /// Backwards-compatible single-lender entrypoint.
    pub fn begin_flash_arbitrage(
        ctx: Context<BeginFlashArbitrage>,
        loan_amount: u64,
        min_profit_bps: u64,
        expected_commit: [u8; 32],
        deadline_slot: u64,
    ) -> Result<()> {
        let cfg = &ctx.accounts.config;
        require!(!cfg.paused, ArbError::ContractPaused);
        require!(
            Clock::get()?.slot <= deadline_slot,
            ArbError::BundleExpired
        );
        require!(
            min_profit_bps >= cfg.min_profit_bps && min_profit_bps >= MIN_PROFIT_BPS,
            ArbError::ProfitBelow8Bps
        );

        let ix_sysvar = &ctx.accounts.instructions_sysvar;
        let current_idx = load_current_index_checked(ix_sysvar)?;
        let settle_disc = crate::instruction::SettleFlashArbitrage::DISCRIMINATOR;

        let mut found_atomic_settle = false;
        let mut idx = current_idx + 1;
        while let Ok(ix) = load_instruction_at_checked(idx as usize, ix_sysvar) {
            if ix.program_id == crate::ID && ix.data.len() >= 8 && ix.data[..8] == settle_disc {
                found_atomic_settle = true;
                break;
            }
            if ix.program_id != spl_token::ID
                && ix.program_id != crate::ID
                && !cfg.approved_dex_programs.contains(&ix.program_id)
                && !cfg.approved_lender_programs.contains(&ix.program_id)
            {
                return err!(ArbError::UnapprovedDexProgram);
            }
            idx += 1;
        }
        require!(found_atomic_settle, ArbError::MissingAtomicSettle);

        let session = &mut ctx.accounts.session;
        session.beneficiary = ctx.accounts.beneficiary.key();
        session.vault_token_account = ctx.accounts.vault_token_account.key();
        session.pre_balance = ctx.accounts.vault_token_account.amount;
        session.loan_amount = loan_amount;
        session.expected_fees = 0;
        session.provider_count = 1;
        session.trade_count = 1;
        session.min_profit_bps = min_profit_bps;
        session.expected_commit = expected_commit;
        session.active = true;
        Ok(())
    }

    /// Completes the atomic Solana syndicated multi-provider flash-arbitrage batch,
    /// enforces >= 8 bps net profit over total borrowed principal after fees,
    /// and transfers 75% to `beneficiary_token_account` and 25% to `protocol_fee_token_account`.
    pub fn settle_flash_arbitrage(ctx: Context<SettleFlashArbitrage>) -> Result<()> {
        let cfg = &ctx.accounts.config;
        require!(!cfg.paused, ArbError::ContractPaused);

        let session = &mut ctx.accounts.session;
        require!(session.active, ArbError::SessionNotActive);
        session.active = false;

        let post_balance = ctx.accounts.vault_token_account.amount;
        let required_profit = (session.loan_amount as u128)
            .checked_mul(session.min_profit_bps as u128)
            .ok_or(ArbError::MathOverflow)?
            .checked_div(BPS_DENOMINATOR as u128)
            .ok_or(ArbError::MathOverflow)? as u64;

        let required_total = session
            .pre_balance
            .checked_add(session.expected_fees)
            .ok_or(ArbError::MathOverflow)?
            .checked_add(required_profit)
            .ok_or(ArbError::MathOverflow)?;
        require!(
            post_balance >= required_total,
            ArbError::InsufficientArbitrageProfit
        );

        let net_profit = post_balance - session.pre_balance - session.expected_fees;
        let user_payout = ((net_profit as u128 * USER_PAYOUT_BPS as u128)
            / BPS_DENOMINATOR as u128) as u64;
        let protocol_fee = net_profit - user_payout;

        let seeds: &[&[u8]] = &[b"boluxs_config", &[cfg.bump]];
        let signer = &[seeds];

        if user_payout > 0 {
            token::transfer(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.to_account_info(),
                    Transfer {
                        from: ctx.accounts.vault_token_account.to_account_info(),
                        to: ctx.accounts.beneficiary_token_account.to_account_info(),
                        authority: ctx.accounts.config.to_account_info(),
                    },
                    signer,
                ),
                user_payout,
            )?;
        }

        if protocol_fee > 0 {
            token::transfer(
                CpiContext::new_with_signer(
                    ctx.accounts.token_program.to_account_info(),
                    Transfer {
                        from: ctx.accounts.vault_token_account.to_account_info(),
                        to: ctx.accounts.protocol_fee_token_account.to_account_info(),
                        authority: ctx.accounts.config.to_account_info(),
                    },
                    signer,
                ),
                protocol_fee,
            )?;
        }

        emit!(SolanaSyndicatedArbitrageExecuted {
            beneficiary: session.beneficiary,
            mint: ctx.accounts.vault_token_account.mint,
            provider_count: session.provider_count,
            trade_count: session.trade_count,
            loan_amount: session.loan_amount,
            expected_fees: session.expected_fees,
            net_profit,
            user_payout,
            protocol_fee,
        });

        Ok(())
    }

    pub fn set_paused(ctx: Context<AdminOnly>, paused: bool) -> Result<()> {
        ctx.accounts.config.paused = paused;
        Ok(())
    }

    pub fn transfer_authority(ctx: Context<AdminOnly>, new_authority: Pubkey) -> Result<()> {
        require!(new_authority != Pubkey::default(), ArbError::ZeroAddress);
        ctx.accounts.config.pending_authority = new_authority;
        Ok(())
    }

    pub fn accept_authority(ctx: Context<AcceptAuthority>) -> Result<()> {
        let cfg = &mut ctx.accounts.config;
        require!(
            ctx.accounts.pending_authority.key() == cfg.pending_authority,
            ArbError::Unauthorized
        );
        cfg.authority = cfg.pending_authority;
        cfg.pending_authority = Pubkey::default();
        Ok(())
    }
}

#[derive(AnchorSerialize, AnchorDeserialize, Clone, Debug)]
pub struct FlashLenderSlice {
    pub lender_program: Pubkey,
    pub amount: u64,
    pub fee_amount: u64,
}

#[derive(Accounts)]
pub struct InitializeEngine<'info> {
    #[account(
        init,
        payer = authority,
        space = 8 + EngineConfig::INIT_SPACE,
        seeds = [b"boluxs_config"],
        bump
    )]
    pub config: Account<'info, EngineConfig>,
    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BeginFlashArbitrage<'info> {
    #[account(seeds = [b"boluxs_config"], bump = config.bump)]
    pub config: Account<'info, EngineConfig>,
    #[account(
        init_if_needed,
        payer = beneficiary,
        space = 8 + FlashSession::INIT_SPACE,
        seeds = [b"flash_session", beneficiary.key().as_ref()],
        bump
    )]
    pub session: Account<'info, FlashSession>,
    pub vault_token_account: Account<'info, TokenAccount>,
    #[account(mut)]
    pub beneficiary: Signer<'info>,
    /// CHECK: Verified via sysvar instructions ID constraint
    #[account(address = instructions::ID)]
    pub instructions_sysvar: AccountInfo<'info>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct SettleFlashArbitrage<'info> {
    #[account(seeds = [b"boluxs_config"], bump = config.bump)]
    pub config: Account<'info, EngineConfig>,
    #[account(
        mut,
        seeds = [b"flash_session", beneficiary.key().as_ref()],
        bump,
        has_one = beneficiary
    )]
    pub session: Account<'info, FlashSession>,
    pub beneficiary: Signer<'info>,
    #[account(mut)]
    pub vault_token_account: Account<'info, TokenAccount>,
    #[account(mut)]
    pub beneficiary_token_account: Account<'info, TokenAccount>,
    #[account(mut)]
    pub protocol_fee_token_account: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}

#[derive(Accounts)]
pub struct AdminOnly<'info> {
    #[account(mut, seeds = [b"boluxs_config"], bump = config.bump, has_one = authority)]
    pub config: Account<'info, EngineConfig>,
    pub authority: Signer<'info>,
}

#[derive(Accounts)]
pub struct AcceptAuthority<'info> {
    #[account(mut, seeds = [b"boluxs_config"], bump = config.bump)]
    pub config: Account<'info, EngineConfig>,
    pub pending_authority: Signer<'info>,
}

#[account]
#[derive(InitSpace)]
pub struct EngineConfig {
    pub authority: Pubkey,
    pub pending_authority: Pubkey,
    pub protocol_fee_recipient: Pubkey,
    pub paused: bool,
    pub min_profit_bps: u64,
    #[max_len(16)]
    pub approved_dex_programs: Vec<Pubkey>,
    #[max_len(8)]
    pub approved_lender_programs: Vec<Pubkey>,
    pub bump: u8,
}

#[account]
#[derive(InitSpace)]
pub struct FlashSession {
    pub beneficiary: Pubkey,
    pub vault_token_account: Pubkey,
    pub pre_balance: u64,
    pub loan_amount: u64,
    pub expected_fees: u64,
    pub provider_count: u8,
    pub trade_count: u8,
    pub min_profit_bps: u64,
    pub expected_commit: [u8; 32],
    pub active: bool,
}

#[event]
pub struct SolanaSyndicatedArbitrageExecuted {
    pub beneficiary: Pubkey,
    pub mint: Pubkey,
    pub provider_count: u8,
    pub trade_count: u8,
    pub loan_amount: u64,
    pub expected_fees: u64,
    pub net_profit: u64,
    pub user_payout: u64,
    pub protocol_fee: u64,
}

#[error_code]
pub enum ArbError {
    #[msg("Unauthorized caller")]
    Unauthorized,
    #[msg("Zero address supplied")]
    ZeroAddress,
    #[msg("Contract execution paused")]
    ContractPaused,
    #[msg("Bundle deadline slot expired")]
    BundleExpired,
    #[msg("Minimum profit floor must be >= 8 bps (0.08%)")]
    ProfitFloorTooLow,
    #[msg("Trade target below 8 bps minimum")]
    ProfitBelow8Bps,
    #[msg("Realized arbitrage profit below minimum threshold")]
    InsufficientArbitrageProfit,
    #[msg("Atomic settle instruction missing from transaction")]
    MissingAtomicSettle,
    #[msg("Instruction invokes an unapproved DEX program")]
    UnapprovedDexProgram,
    #[msg("Instruction invokes an unapproved flash-loan lender program")]
    UnapprovedLenderProgram,
    #[msg("Too many approved DEX programs")]
    TooManyDexPrograms,
    #[msg("Too many approved flash-loan lender programs")]
    TooManyLenderPrograms,
    #[msg("Invalid syndicated lender slice count (1..4)")]
    InvalidSliceCount,
    #[msg("Invalid batch trade count (1..8)")]
    InvalidTradeCount,
    #[msg("Slice borrow amount must be positive")]
    InvalidSliceAmount,
    #[msg("Flash arbitrage session not active")]
    SessionNotActive,
    #[msg("Arithmetic overflow")]
    MathOverflow,
}

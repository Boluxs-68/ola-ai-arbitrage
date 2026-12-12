import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { PlatformUser, UserRole, AccountStatus } from '../types';
import { formatUsd, truncateAddress } from '../utils/arbitrageMath';
import {
  CheckCircle2,
  Clock,
  Edit2,
  Lock,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
  UserX,
} from 'lucide-react';

export const AdminUsersPage: React.FC = () => {
  const {
    users,
    updateUserRole,
    updateUserStatus,
    softDeleteUser,
    deleteUser,
    setIsRegisterModalOpen,
    currentUser,
    openAuthModal,
    addToast,
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [userToDelete, setUserToDelete] = useState<string | null>(null);

  const isAdmin = currentUser?.role === 'Admin';
  const pendingUsers = users.filter((u) => u.status === 'PENDING');
  const activeCount = users.filter((u) => u.status === 'ACTIVE').length;

  const handleStatusClick = (targetUserId: string, targetStatus: AccountStatus) => {
    if (!isAdmin) {
      addToast({
        type: 'warning',
        title: 'Admin Access Required',
        message: 'Please sign in with your Admin account to modify user status.',
      });
      openAuthModal('Admin');
      return;
    }
    updateUserStatus(targetUserId, targetStatus);
  };

  const handleRoleChange = (targetUserId: string, targetRole: UserRole) => {
    if (!isAdmin) {
      addToast({
        type: 'warning',
        title: 'Admin Access Required',
        message: 'Please sign in with your Admin account to modify user roles.',
      });
      openAuthModal('Admin');
      return;
    }
    updateUserRole(targetUserId, targetRole);
  };

  const handleDeleteClick = (targetUserId: string) => {
    if (!isAdmin) {
      addToast({
        type: 'warning',
        title: 'Admin Access Required',
        message: 'Please sign in with your Admin account to delete users.',
      });
      openAuthModal('Admin');
      return;
    }
    setUserToDelete(targetUserId);
  };

  const filteredUsers = users.filter((u) => {
    if (roleFilter !== 'ALL' && u.role.toLowerCase() !== roleFilter.toLowerCase()) return false;
    if (statusFilter !== 'ALL' && u.status.toLowerCase() !== statusFilter.toLowerCase()) return false;
    if (searchQuery) {
      const q = searchQuery.toLowerCase();
      return (
        u.walletAddress.toLowerCase().includes(q) ||
        u.username.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q)
      );
    }
    return true;
  });

  return (
    <div id="admin-users-page-root" className="space-y-4 py-4 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-[#e0e0e0] font-sans">
      {/* Header */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-4 flex flex-col md:flex-row items-start md:items-center justify-between gap-3 font-mono">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-[3px] bg-[#16161a] border border-[#222224] flex items-center justify-center text-[#00d1ff]">
            <Users className="w-4 h-4" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-white uppercase tracking-wider">User Registry & Access Control</h2>
            <p className="text-[11px] text-[#808080]">
              Role privileges, trader size tiers, account lifecycle status, and compliance controls.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          {!isAdmin && (
            <button
              id="admin-users-login-btn"
              onClick={() => openAuthModal('Admin')}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-[#fef3c7] hover:bg-[#fde68a] text-[#b45309] border border-[#d97706] rounded-[3px] text-xs font-mono font-bold transition-all shadow-xs cursor-pointer"
              title="Sign in as Admin to approve, suspend, or delete users"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-[#d97706]" />
              <span>Sign In as Admin</span>
            </button>
          )}

          <button
            id="admin-register-user-btn"
            onClick={() => setIsRegisterModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#059669] hover:bg-[#047857] text-white rounded-[3px] text-xs font-mono font-bold transition-all shadow-sm cursor-pointer"
          >
            <UserPlus className="w-3.5 h-3.5" />
            <span>+ Register New User</span>
          </button>

          <div className="bg-[#141416] px-2.5 py-1.5 rounded-[3px] border border-[#222224] text-xs font-mono">
            <span className="text-[#808080]">Total Users:</span>{' '}
            <span className="text-[#00ff88] font-bold">{users.length}</span>
          </div>
        </div>
      </div>

      {/* Admin Power Authority Banner */}
      <div className="bg-[#1e1b4b]/40 border border-[#6366f1]/40 rounded-[4px] p-3 flex items-center justify-between text-xs font-mono">
        <div className="flex items-center gap-2.5">
          <div className="w-6 h-6 rounded bg-[#6366f1]/20 border border-[#6366f1]/40 flex items-center justify-center text-[#818cf8]">
            <ShieldAlert className="w-3.5 h-3.5" />
          </div>
          <div>
            <span className="text-white font-bold">Admin Security Authority (Firestore Rules Level):</span>{' '}
            <span className="text-[#c7d2fe]">
              You have supreme access control to <strong className="text-[#34d399]">Approve</strong>,{' '}
              <strong className="text-[#fbbf24]">Suspend</strong>, or{' '}
              <strong className="text-[#f87171]">Delete</strong> any platform user.
            </span>
          </div>
        </div>
        <span className="text-[10px] bg-[#6366f1]/20 text-[#a5b4fc] px-2 py-0.5 rounded font-bold uppercase border border-[#6366f1]/30">
          Zero-Trust RBAC Active
        </span>
      </div>

      {/* Delete Confirmation Modal */}
      {userToDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-xs font-mono">
          <div className="bg-[#141416] border border-[#ff4444]/40 rounded-[4px] p-5 max-w-sm w-full space-y-4 shadow-2xl">
            <div className="flex items-center gap-2 text-[#ff4444] font-bold text-sm">
              <Trash2 className="w-4 h-4" />
              <span>Confirm User Deletion</span>
            </div>
            <p className="text-xs text-[#a0a0a0] leading-relaxed">
              Are you sure you want to permanently delete user <strong className="text-white">{userToDelete}</strong> from Firestore? This action will immediately revoke all trading and flash-loan access.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                onClick={() => setUserToDelete(null)}
                className="px-3 py-1.5 bg-[#1f1f23] hover:bg-[#28282e] text-[#e0e0e0] rounded-[3px] text-xs font-bold cursor-pointer"
              >
                Cancel
              </button>
              <button
                onClick={async () => {
                  await deleteUser(userToDelete);
                  setUserToDelete(null);
                }}
                className="px-3 py-1.5 bg-[#dc2626] hover:bg-[#b91c1c] text-white rounded-[3px] text-xs font-bold cursor-pointer flex items-center gap-1.5"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Delete User</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Pending Approvals High-Priority Queue Banner */}
      {pendingUsers.length > 0 && (
        <div className="bg-[#1c1810] border border-[#f59e0b]/50 rounded-[4px] p-4 text-xs font-mono space-y-3 shadow-md">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-7 h-7 rounded-[3px] bg-[#f59e0b]/20 border border-[#f59e0b]/40 flex items-center justify-center text-[#f59e0b] shrink-0">
                <Clock className="w-4 h-4 animate-pulse" />
              </div>
              <div>
                <h3 className="text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2">
                  <span>Pending Approval Queue</span>
                  <span className="text-[10px] bg-[#f59e0b] text-black px-1.5 py-0.2 rounded font-bold">
                    {pendingUsers.length} REGISTRATION{pendingUsers.length > 1 ? 'S' : ''} AWAITING APPROVAL
                  </span>
                </h3>
                <p className="text-[11px] text-[#fbbf24]">
                  New users are blocked from accessing the User Dashboard and live flash trading until you approve their account.
                </p>
              </div>
            </div>

            <button
              onClick={() => setStatusFilter(statusFilter === 'PENDING' ? 'ALL' : 'PENDING')}
              className={`px-3 py-1 border rounded-[3px] text-[11px] font-bold cursor-pointer transition-colors ${
                statusFilter === 'PENDING'
                  ? 'bg-[#f59e0b] text-black border-[#f59e0b]'
                  : 'bg-[#f59e0b]/20 hover:bg-[#f59e0b]/30 text-[#fbbf24] border-[#f59e0b]/40'
              }`}
            >
              {statusFilter === 'PENDING' ? 'Show All Users' : 'Filter Pending Only'}
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 pt-1">
            {pendingUsers.map((pUser) => (
              <div
                key={pUser.id}
                className="bg-[#121217] border border-[#f59e0b]/30 rounded-[3px] p-3 flex flex-col justify-between space-y-2 hover:border-[#f59e0b]/60 transition-colors"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white text-[11px]">{pUser.username}</span>
                    <span className="text-[9px] bg-[#f59e0b]/20 text-[#fbbf24] px-1.5 py-0.2 rounded font-bold uppercase border border-[#f59e0b]/30">
                      {pUser.role}
                    </span>
                  </div>
                  <div className="text-[10px] text-[#808080] truncate mt-0.5">{pUser.email}</div>
                  <div className="text-[10px] text-[#00d1ff] truncate mt-0.5" title={pUser.walletAddress}>
                    {pUser.walletAddress}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-1 border-t border-[#22222a]">
                  <span className="text-[10px] text-[#808080]">
                    {new Date(pUser.registeredAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                  <button
                    onClick={() => handleStatusClick(pUser.id, 'ACTIVE')}
                    className="px-2.5 py-1 bg-[#10b981] hover:bg-[#059669] text-white rounded-[2px] text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1 transition-colors shadow-xs"
                    title="Approve and activate this user account"
                  >
                    <UserCheck className="w-3 h-3" />
                    <span>Approve &amp; Activate</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] p-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3 h-3 text-[#808080] absolute left-2 top-2" />
            <input
              type="text"
              placeholder="Search wallet / user / email..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-6 pr-2 py-1 bg-[#16161a] border border-[#222224] rounded-[3px] text-[#e0e0e0] placeholder-[#55555c] text-[11px] focus:outline-none focus:border-[#00ff88] w-56"
            />
          </div>

          {/* Quick Filter Tabs */}
          <div className="flex items-center gap-1 bg-[#141416] p-0.5 rounded-[3px] border border-[#222224]">
            <button
              onClick={() => setStatusFilter('ALL')}
              className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold cursor-pointer transition-colors ${
                statusFilter === 'ALL'
                  ? 'bg-[#222228] text-white'
                  : 'text-[#808080] hover:text-white'
              }`}
            >
              All ({users.length})
            </button>
            <button
              onClick={() => setStatusFilter('PENDING')}
              className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold cursor-pointer transition-colors flex items-center gap-1 ${
                statusFilter === 'PENDING'
                  ? 'bg-[#f59e0b] text-black'
                  : pendingUsers.length > 0
                  ? 'text-[#fbbf24] hover:bg-[#f59e0b]/10'
                  : 'text-[#808080] hover:text-white'
              }`}
            >
              <span>Pending Review</span>
              {pendingUsers.length > 0 && (
                <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b] animate-ping"></span>
              )}
              <span>({pendingUsers.length})</span>
            </button>
            <button
              onClick={() => setStatusFilter('ACTIVE')}
              className={`px-2 py-0.5 rounded-[2px] text-[10px] font-bold cursor-pointer transition-colors ${
                statusFilter === 'ACTIVE'
                  ? 'bg-[#10b981] text-white'
                  : 'text-[#808080] hover:text-white'
              }`}
            >
              Active ({activeCount})
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[#808080]">Role:</span>
            <select
              value={roleFilter}
              onChange={(e) => setRoleFilter(e.target.value)}
              className="bg-[#16161a] border border-[#222224] text-[#e0e0e0] rounded-[3px] px-2 py-1 text-[11px] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Roles</option>
              <option value="Trader">Trader</option>
              <option value="Pro">Pro Trader</option>
              <option value="Quant">Quant Fund</option>
              <option value="Admin">Admin</option>
            </select>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="text-[#808080]">Status:</span>
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-[#16161a] border border-[#222224] text-[#e0e0e0] rounded-[3px] px-2 py-1 text-[11px] focus:outline-none cursor-pointer"
            >
              <option value="ALL">All Statuses</option>
              <option value="ACTIVE">Active</option>
              <option value="PENDING">Pending Review</option>
              <option value="SUSPENDED">Suspended</option>
              <option value="SOFT_DELETED">Soft Deleted</option>
            </select>
          </div>
        </div>

        <span className="text-[#808080] text-[10px]">
          Showing {filteredUsers.length} of {users.length} Users
        </span>
      </div>

      {/* Users Table */}
      <div className="bg-[#0f0f11] border border-[#222224] rounded-[4px] overflow-hidden font-mono">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-[#e0e0e0]">
            <thead className="bg-[#0c0c0e] text-[10px] text-[#808080] uppercase tracking-wider border-b border-[#222224]">
              <tr>
                <th className="py-2.5 px-3">User / Wallet</th>
                <th className="py-2.5 px-3">Role</th>
                <th className="py-2.5 px-3">Status</th>
                <th className="py-2.5 px-3">Volume Traded</th>
                <th className="py-2.5 px-3">Realized PnL (75%)</th>
                <th className="py-2.5 px-3">Executions</th>
                <th className="py-2.5 px-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#222224]">
              {filteredUsers.map((user) => (
                <tr key={user.id} className="hover:bg-[#141416] transition-colors">
                  <td className="py-2.5 px-3">
                    <div className="font-bold text-white text-[11px] flex items-center gap-1.5">
                      <span>{user.username}</span>
                      <span className="text-[10px] text-[#55555c]">({user.email})</span>
                    </div>
                    <div className="text-[10px] text-[#00d1ff] mt-0.5">
                      {user.walletAddress}
                    </div>
                  </td>

                  <td className="py-2.5 px-3">
                    <select
                      value={user.role}
                      onChange={(e) => handleRoleChange(user.id, e.target.value as UserRole)}
                      className="bg-[#16161a] border border-[#222224] text-white rounded-[3px] px-1.5 py-0.5 text-[11px] font-bold focus:outline-none cursor-pointer"
                    >
                      <option value="Trader">TRADER</option>
                      <option value="Pro">PRO</option>
                      <option value="Quant">QUANT</option>
                      <option value="Admin">ADMIN</option>
                    </select>
                  </td>

                  <td className="py-2.5 px-3">
                    {user.status === 'PENDING' ? (
                      <span className="text-[9px] px-1.5 py-0.5 rounded-[2px] font-bold bg-[#fef3c7] text-[#b45309] border border-[#fde68a] flex items-center gap-1 w-fit">
                        <span className="w-1.5 h-1.5 rounded-full bg-[#f59e0b] animate-ping"></span>
                        <span>PENDING REVIEW</span>
                      </span>
                    ) : (
                      <span
                        className={`text-[9px] px-1.5 py-0.5 rounded-[2px] font-bold ${
                          user.status === 'ACTIVE'
                            ? 'status-chip-optimal'
                            : user.status === 'SUSPENDED'
                            ? 'status-chip-error'
                            : user.status === 'SOFT_DELETED'
                            ? 'bg-[#18181c] text-[#808080] border border-[#222224]'
                            : 'status-chip-warn'
                        }`}
                      >
                        {user.status}
                      </span>
                    )}
                  </td>

                  <td className="py-2.5 px-3 font-semibold text-white">
                    {formatUsd(user.totalVolumeUsd)}
                  </td>

                  <td className="py-2.5 px-3 font-bold text-[#00ff88]">
                    +{formatUsd(user.totalProfitUsd)}
                  </td>

                  <td className="py-2.5 px-3 text-[#808080]">
                    {user.successfulTrades} / {user.successfulTrades + user.revertedTrades}
                  </td>

                  <td className="py-2.5 px-3 text-right">
                    <div className="flex items-center justify-end gap-1.5">
                      {user.status === 'PENDING' ? (
                        <button
                          onClick={() => handleStatusClick(user.id, 'ACTIVE')}
                          className="px-2.5 py-1 bg-[#10b981] hover:bg-[#059669] text-white rounded-[2px] text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1 transition-colors shadow-xs"
                          title="Approve user registration and unlock dashboard access"
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>Approve &amp; Activate</span>
                        </button>
                      ) : user.status === 'ACTIVE' ? (
                        <button
                          onClick={() => handleStatusClick(user.id, 'SUSPENDED')}
                          className="px-2 py-0.5 bg-[#f59e0b]/15 hover:bg-[#f59e0b]/30 border border-[#f59e0b]/40 text-[#f59e0b] rounded-[2px] text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1"
                          title="Suspend this user account"
                        >
                          <UserX className="w-3 h-3" />
                          <span>Suspend</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => handleStatusClick(user.id, 'ACTIVE')}
                          className="px-2 py-0.5 bg-[#10b981]/15 hover:bg-[#10b981]/30 border border-[#10b981]/40 text-[#10b981] rounded-[2px] text-[10px] font-bold uppercase cursor-pointer flex items-center gap-1"
                          title="Approve and activate this user account"
                        >
                          <UserCheck className="w-3 h-3" />
                          <span>Approve</span>
                        </button>
                      )}

                      <button
                        onClick={() => handleDeleteClick(user.id)}
                        title="Delete user from Firestore (Admin only power)"
                        className="p-1 bg-[#16161a] hover:bg-[#ef4444]/20 hover:text-[#ef4444] text-[#808080] border border-[#222224] rounded-[2px] cursor-pointer transition-colors"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

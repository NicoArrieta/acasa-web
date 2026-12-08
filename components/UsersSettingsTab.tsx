"use client";

import React, { useEffect, useState, useCallback } from "react";
import { SUPABASE_ANON_KEY, SUPABASE_URL, supabase } from "@/lib/supabase";
import {
  Users,
  UserPlus,
  Pencil,
  Trash2,
  Save,
  X,
  RefreshCw,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Shield,
  AtSign,
} from "lucide-react";

export interface AdminUserRecord {
  id: string;
  email: string;
  username: string;
  displayName: string;
  role: "admin" | "editor";
  confirmed: boolean;
  createdAt?: string;
  lastSignInAt?: string | null;
  isSelf?: boolean;
}

async function callAdminUsersFunction(body: Record<string, unknown>) {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;
  if (!token) {
    throw new Error("Tu sesión expiró. Volvé a iniciar sesión.");
  }

  const res = await fetch(`${SUPABASE_URL}/functions/v1/admin-users`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(body),
  });

  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(payload?.error || "Error al operar con usuarios.");
  }
  return payload;
}

/**
 * User account & username management tab rendered inside SettingsManagerView.
 */
export default function UsersSettingsTab() {
  const [users, setUsers] = useState<AdminUserRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Create form state
  const [isCreating, setIsCreating] = useState(false);
  const [newUsername, setNewUsername] = useState("");
  const [newDisplayName, setNewDisplayName] = useState("");
  const [newEmail, setNewEmail] = useState("");
  const [newRole, setNewRole] = useState<"admin" | "editor">("admin");
  const [newPassword, setNewPassword] = useState("");
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [submittingCreate, setSubmittingCreate] = useState(false);

  // Edit user modal/inline state
  const [editingUser, setEditingUser] = useState<AdminUserRecord | null>(null);
  const [editUsername, setEditUsername] = useState("");
  const [editDisplayName, setEditDisplayName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRole, setEditRole] = useState<"admin" | "editor">("admin");
  const [editPassword, setEditPassword] = useState("");
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [submittingEdit, setSubmittingEdit] = useState(false);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await callAdminUsersFunction({ action: "list" });
      setUsers(Array.isArray(data?.users) ? data.users : []);
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo cargar el listado de usuarios.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadUsers();
  }, [loadUsers]);

  const showSuccess = (msg: string) => {
    setSuccessMsg(msg);
    setTimeout(() => setSuccessMsg(null), 5000);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSubmittingCreate(true);
    try {
      const data = await callAdminUsersFunction({
        action: "create",
        username: newUsername,
        displayName: newDisplayName,
        email: newEmail,
        role: newRole,
        password: newPassword,
      });
      if (data?.user) {
        setUsers((prev) => [...prev, data.user]);
      } else {
        await loadUsers();
      }
      setNewUsername("");
      setNewDisplayName("");
      setNewEmail("");
      setNewPassword("");
      setNewRole("admin");
      setIsCreating(false);
      showSuccess(`¡Usuario "${data?.user?.username || newUsername}" creado y habilitado para ingresar!`);
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo crear el usuario.");
    } finally {
      setSubmittingCreate(false);
    }
  };

  const startEditing = (u: AdminUserRecord) => {
    setEditingUser(u);
    setEditUsername(u.username);
    setEditDisplayName(u.displayName);
    setEditEmail(u.email);
    setEditRole(u.role || "admin");
    setEditPassword("");
    setShowEditPassword(false);
    setErrorMsg(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setErrorMsg(null);
    setSubmittingEdit(true);
    try {
      const data = await callAdminUsersFunction({
        action: "update",
        userId: editingUser.id,
        username: editUsername,
        displayName: editDisplayName,
        email: editEmail,
        role: editRole,
        ...(editPassword.trim() ? { password: editPassword } : {}),
      });

      const updatedUser = data?.user;
      if (updatedUser) {
        setUsers((prev) =>
          prev.map((u) => (u.id === editingUser.id ? { ...u, ...updatedUser } : u))
        );
        if (editingUser.isSelf) {
          await supabase.auth.refreshSession();
          window.dispatchEvent(
            new CustomEvent("admin_profile_updated", {
              detail: {
                username: updatedUser.username,
                displayName: updatedUser.displayName,
              },
            })
          );
        }
      } else {
        await loadUsers();
      }

      setEditingUser(null);
      showSuccess(`¡Usuario "@${updatedUser?.username || editUsername}" actualizado con éxito!`);
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo actualizar el usuario.");
    } finally {
      setSubmittingEdit(false);
    }
  };

  const handleDeleteUser = async (u: AdminUserRecord) => {
    if (u.isSelf) return;
    if (
      !confirm(
        `¿Seguro que querés eliminar el usuario "@${u.username}" (${u.email})? Esta acción no se puede deshacer.`
      )
    ) {
      return;
    }

    setErrorMsg(null);
    try {
      await callAdminUsersFunction({ action: "delete", userId: u.id });
      setUsers((prev) => prev.filter((item) => item.id !== u.id));
      showSuccess(`Usuario "@${u.username}" eliminado.`);
    } catch (err: any) {
      setErrorMsg(err?.message || "No se pudo eliminar el usuario.");
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-gray-200/80 shadow-xs overflow-hidden">
      <div className="p-5 sm:p-6 border-b border-gray-100 flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-50/50">
        <div className="flex items-center space-x-2.5">
          <Users size={18} className="text-[#c25e1a]" />
          <div>
            <h3 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
              Usuarios y Acceso al Panel
            </h3>
            <p className="text-[11px] text-gray-500">
              Administrá nombres de usuario, contraseñas y cuentas habilitadas para ingresar a `/admin` y ver productos deshabilitados.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => {
            setIsCreating((prev) => !prev);
            setErrorMsg(null);
          }}
          className="inline-flex items-center justify-center space-x-2 px-4 py-2.5 rounded-xl bg-[#FC7D00] hover:bg-[#e06e00] text-white text-xs font-bold uppercase tracking-wider transition-all shadow-xs cursor-pointer"
        >
          {isCreating ? <X size={15} /> : <UserPlus size={15} />}
          <span>{isCreating ? "Cancelar" : "Nuevo Usuario"}</span>
        </button>
      </div>

      <div className="p-5 sm:p-6 space-y-5">
        {errorMsg && (
          <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-semibold flex items-center space-x-2">
            <AlertCircle size={16} className="shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {successMsg && (
          <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center space-x-2">
            <CheckCircle2 size={16} className="shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}

        {/* Create Form */}
        {isCreating && (
          <form
            onSubmit={handleCreateUser}
            className="p-5 rounded-2xl border-2 border-orange-200 bg-orange-50/30 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-[#c25e1a]">
                Crear Nueva Cuenta de Usuario
              </h4>
              <span className="text-[10px] font-medium text-gray-500">
                Queda activa al instante sin confirmación de email
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Nombre de usuario * (para login)
                </label>
                <div className="relative">
                  <AtSign
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={32}
                    value={newUsername}
                    onChange={(e) => setNewUsername(e.target.value)}
                    placeholder="ej: ventas.lujan"
                    className="w-full pl-8 pr-3 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Nombre visible
                </label>
                <input
                  type="text"
                  value={newDisplayName}
                  onChange={(e) => setNewDisplayName(e.target.value)}
                  placeholder="ej: Sofía Pérez"
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={newEmail}
                  onChange={(e) => setNewEmail(e.target.value)}
                  placeholder="usuario@acasatienda.com.ar"
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Contraseña * (mín. 6 caracteres)
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="••••••"
                    className="w-full px-3 pr-9 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    {showNewPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Rol
                </label>
                <select
                  value={newRole}
                  onChange={(e) => setNewRole(e.target.value as "admin" | "editor")}
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00] font-semibold"
                >
                  <option value="admin">Administrador</option>
                  <option value="editor">Vendedor / Editor</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="submit"
                disabled={submittingCreate}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-black hover:bg-zinc-800 text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                {submittingCreate ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Creando...</span>
                  </>
                ) : (
                  <>
                    <Save size={14} />
                    <span>Crear Usuario</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Edit User Inline Card */}
        {editingUser && (
          <form
            onSubmit={handleSaveEdit}
            className="p-5 rounded-2xl border-2 border-gray-900 bg-gray-50/70 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h4 className="font-heading text-xs font-bold uppercase tracking-wider text-gray-900">
                Editando usuario @{editingUser.username}
              </h4>
              <button
                type="button"
                onClick={() => setEditingUser(null)}
                className="text-xs font-bold text-gray-500 hover:text-black flex items-center gap-1 cursor-pointer"
              >
                <X size={14} />
                <span>Cerrar</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Nombre de usuario *
                </label>
                <div className="relative">
                  <AtSign
                    size={13}
                    className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                  />
                  <input
                    type="text"
                    required
                    minLength={3}
                    maxLength={32}
                    value={editUsername}
                    onChange={(e) => setEditUsername(e.target.value)}
                    className="w-full pl-8 pr-3 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00] font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Nombre visible
                </label>
                <input
                  type="text"
                  value={editDisplayName}
                  onChange={(e) => setEditDisplayName(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Email *
                </label>
                <input
                  type="email"
                  required
                  value={editEmail}
                  onChange={(e) => setEditEmail(e.target.value)}
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00]"
                />
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Nueva contraseña (opcional)
                </label>
                <div className="relative">
                  <input
                    type={showEditPassword ? "text" : "password"}
                    minLength={6}
                    value={editPassword}
                    onChange={(e) => setEditPassword(e.target.value)}
                    placeholder="Dejar vacío para mantener"
                    className="w-full px-3 pr-9 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00]"
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditPassword((p) => !p)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-700 cursor-pointer"
                  >
                    {showEditPassword ? <EyeOff size={14} /> : <Eye size={14} />}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-gray-600 mb-1">
                  Rol
                </label>
                <select
                  value={editRole}
                  onChange={(e) => setEditRole(e.target.value as "admin" | "editor")}
                  className="w-full px-3 py-2.5 text-xs border border-gray-300 rounded-xl bg-white outline-none focus:border-[#FC7D00] font-semibold"
                >
                  <option value="admin">Administrador</option>
                  <option value="editor">Vendedor / Editor</option>
                </select>
              </div>
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="submit"
                disabled={submittingEdit}
                className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl bg-[#FC7D00] hover:bg-[#e06e00] text-white text-xs font-bold uppercase tracking-wider cursor-pointer disabled:opacity-60"
              >
                {submittingEdit ? (
                  <>
                    <RefreshCw size={14} className="animate-spin" />
                    <span>Guardando...</span>
                  </>
                ) : (
                  <>
                    <Save size={14} />
                    <span>Guardar Cambios</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* Users List */}
        {loading ? (
          <div className="space-y-3 animate-pulse">
            {Array.from({ length: 3 }).map((_, idx) => (
              <div
                key={idx}
                className="p-4 rounded-2xl border border-gray-200 flex items-center justify-between"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gray-100" />
                  <div className="space-y-1.5">
                    <div className="h-3.5 w-36 bg-gray-100 rounded" />
                    <div className="h-3 w-48 bg-gray-100 rounded" />
                  </div>
                </div>
                <div className="h-8 w-24 bg-gray-100 rounded-lg" />
              </div>
            ))}
          </div>
        ) : users.length === 0 ? (
          <div className="text-center py-10 bg-gray-50 rounded-xl border border-dashed border-gray-300 text-xs text-gray-500">
            No se encontraron usuarios registrados.
          </div>
        ) : (
          <div className="divide-y divide-gray-100 border border-gray-200/80 rounded-2xl overflow-hidden">
            {users.map((u) => (
              <div
                key={u.id}
                className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/70 transition-colors bg-white"
              >
                <div className="flex items-center gap-3.5 min-w-0">
                  <div className="w-10 h-10 rounded-full bg-orange-100 text-[#c25e1a] font-heading font-extrabold text-sm flex items-center justify-center shrink-0 uppercase">
                    {(u.username?.[0] || u.email?.[0] || "U").toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-gray-900 truncate">
                        {u.displayName || u.username}
                      </span>
                      <span className="px-2 py-0.5 rounded-full text-[11px] font-mono font-bold bg-gray-100 text-gray-800 border border-gray-200">
                        @{u.username}
                      </span>
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider inline-flex items-center gap-1 ${
                          u.role === "admin"
                            ? "bg-orange-50 text-[#c25e1a] border border-orange-200"
                            : "bg-blue-50 text-blue-700 border border-blue-200"
                        }`}
                      >
                        <Shield size={10} />
                        <span>{u.role === "admin" ? "Admin" : "Vendedor"}</span>
                      </span>
                      {u.isSelf && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          Tu sesión
                        </span>
                      )}
                      {!u.confirmed && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                          Email sin confirmar
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-gray-500 font-mono truncate mt-0.5">{u.email}</p>
                  </div>
                </div>

                <div className="flex items-center gap-2 justify-end shrink-0">
                  <button
                    type="button"
                    onClick={() => startEditing(u)}
                    className="px-3 py-2 rounded-xl border border-gray-200 hover:border-[#FC7D00] hover:text-[#FC7D00] text-gray-700 text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Pencil size={13} />
                    <span>Editar</span>
                  </button>
                  {!u.isSelf && (
                    <button
                      type="button"
                      onClick={() => handleDeleteUser(u)}
                      className="p-2 rounded-xl border border-gray-200 hover:border-red-300 hover:bg-red-50 text-gray-500 hover:text-red-600 transition-colors cursor-pointer"
                      title="Eliminar usuario"
                    >
                      <Trash2 size={14} />
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

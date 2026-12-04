"use client";

import React, { useState, useEffect } from "react";
import type { AdminUser } from "@/lib/types";
import {
  listAdminUsers,
  createAdminUser,
  updateAdminUser,
  deleteAdminUser,
} from "@/lib/admin-auth";
import PasswordInput from "@/components/PasswordInput";
import {
  Users,
  UserPlus,
  Pencil,
  Trash2,
  Check,
  X,
  AlertCircle,
  ShieldCheck,
} from "lucide-react";

interface UsersManagerViewProps {
  currentUser: AdminUser;
  onCurrentUserUpdated?: (user: AdminUser) => void;
}

export default function UsersManagerView({
  currentUser,
  onCurrentUserUpdated,
}: UsersManagerViewProps) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [listError, setListError] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Modal Create / Edit state
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [targetUser, setTargetUser] = useState<AdminUser | null>(null);
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [password, setPassword] = useState("");
  const [formError, setFormError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const loadUsers = async () => {
    setLoading(true);
    setListError(null);
    const res = await listAdminUsers();
    if (!res.success || !res.users) {
      setListError(res.error || "No se pudieron cargar los usuarios.");
    } else {
      setUsers(res.users);
    }
    setLoading(false);
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  const openCreateModal = () => {
    setModalMode("create");
    setTargetUser(null);
    setUsername("");
    setDisplayName("");
    setPassword("");
    setFormError(null);
  };

  const openEditModal = (user: AdminUser) => {
    setModalMode("edit");
    setTargetUser(user);
    setUsername(user.username);
    setDisplayName(user.displayName || "");
    setPassword("");
    setFormError(null);
  };

  const closeModal = () => {
    setModalMode(null);
    setTargetUser(null);
    setFormError(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setIsSaving(true);

    try {
      if (modalMode === "create") {
        const res = await createAdminUser({
          username,
          password,
          displayName,
        });
        if (!res.success || !res.user) {
          setFormError(res.error || "No se pudo crear el usuario.");
          return;
        }
        setUsers((prev) => [...prev, res.user!]);
        closeModal();
        setStatusMessage(`Usuario "@${res.user.username}" creado con éxito.`);
      } else if (modalMode === "edit" && targetUser) {
        const res = await updateAdminUser({
          userId: targetUser.id,
          username,
          displayName,
          newPassword: password,
        });
        if (!res.success || !res.user) {
          setFormError(res.error || "No se pudo actualizar el usuario.");
          return;
        }
        setUsers((prev) => prev.map((u) => (u.id === res.user!.id ? res.user! : u)));
        if (res.user.id === currentUser.id) {
          onCurrentUserUpdated?.(res.user);
        }
        closeModal();
        setStatusMessage(`Usuario "@${res.user.username}" actualizado.`);
      }
      setTimeout(() => setStatusMessage(null), 3500);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (user: AdminUser) => {
    if (user.id === currentUser.id) {
      alert("No podés eliminar tu propio usuario en sesión.");
      return;
    }
    if (users.length <= 1) {
      alert("Debe quedar al menos un usuario administrador.");
      return;
    }

    const confirmed = confirm(
      `¿Eliminar al usuario "@${user.username}"?\n\nEsta acción no afecta productos, categorías, pedidos ni ningún contenido subido.`
    );
    if (!confirmed) return;

    const res = await deleteAdminUser(user.id);
    if (!res.success) {
      alert(res.error || "No se pudo eliminar el usuario.");
      return;
    }

    setUsers((prev) => prev.filter((u) => u.id !== user.id));
    setStatusMessage(`Usuario "@${user.username}" eliminado. El contenido de la tienda permanece intacto.`);
    setTimeout(() => setStatusMessage(null), 4000);
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 sm:p-6 rounded-2xl border border-gray-200/80 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center space-x-3.5">
          <div className="w-11 h-11 rounded-2xl bg-orange-50 border border-orange-200/70 flex items-center justify-center text-[#FC7D00]">
            <Users size={22} />
          </div>
          <div>
            <h3 className="font-heading text-base sm:text-lg font-bold text-gray-900 uppercase tracking-wide">
              Usuarios Administradores
            </h3>
            <p className="text-xs text-gray-500">
              Gestioná accesos al panel. Borrar un usuario nunca elimina productos, pedidos ni contenido cargado.
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={openCreateModal}
          className="bg-[#FC7D00] hover:bg-[#e66c00] text-white text-xs font-bold uppercase tracking-wider px-5 py-2.5 rounded-xl flex items-center justify-center space-x-2 transition-all shadow-sm cursor-pointer"
        >
          <UserPlus size={16} />
          <span>Registrar Usuario</span>
        </button>
      </div>

      {statusMessage && (
        <div className="bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2">
          <Check size={15} className="text-emerald-600 flex-shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      {listError && (
        <div className="bg-red-50 border border-red-200 text-red-700 text-xs font-semibold px-4 py-3 rounded-xl flex items-center space-x-2">
          <AlertCircle size={15} className="flex-shrink-0" />
          <span>{listError}</span>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-gray-200/80 shadow-sm overflow-hidden">
        {loading ? (
          <div className="p-10 text-center text-xs text-gray-500">Cargando usuarios...</div>
        ) : users.length === 0 ? (
          <div className="p-10 text-center text-xs text-gray-500">No hay usuarios registrados.</div>
        ) : (
          <div className="divide-y divide-gray-100">
            {users.map((u) => {
              const isSelf = u.id === currentUser.id;
              const isLast = users.length <= 1;
              return (
                <div
                  key={u.id}
                  className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/70 transition-colors"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-sm text-gray-900 font-mono">@{u.username}</span>
                      {u.displayName && (
                        <span className="text-xs text-gray-600 font-medium">· {u.displayName}</span>
                      )}
                      {isSelf && (
                        <span className="inline-flex items-center space-x-1 px-2.5 py-0.5 rounded-full bg-orange-100 text-[#c25e1a] text-[10px] font-bold uppercase tracking-wider">
                          <ShieldCheck size={11} />
                          <span>Tu sesión</span>
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] text-gray-400">
                      Creado el {new Date(u.createdAt).toLocaleDateString("es-AR")}
                    </p>
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      type="button"
                      onClick={() => openEditModal(u)}
                      className="px-3 py-2 rounded-xl border border-gray-200 text-xs font-semibold text-gray-700 hover:bg-gray-100 flex items-center space-x-1.5 cursor-pointer"
                    >
                      <Pencil size={13} />
                      <span>Editar / Clave</span>
                    </button>

                    <button
                      type="button"
                      disabled={isSelf || isLast}
                      onClick={() => handleDelete(u)}
                      title={
                        isSelf
                          ? "No podés eliminar tu propio usuario en sesión"
                          : isLast
                          ? "Debe quedar al menos un administrador"
                          : "Eliminar usuario"
                      }
                      className="px-3 py-2 rounded-xl border border-red-200 text-xs font-semibold text-red-600 hover:bg-red-50 flex items-center space-x-1.5 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed"
                    >
                      <Trash2 size={13} />
                      <span>Eliminar</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Create / Edit Modal */}
      {modalMode && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-gray-200 overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between bg-[#faf9f8]">
              <h4 className="font-heading text-sm font-bold text-gray-900 uppercase tracking-wider">
                {modalMode === "create"
                  ? "Registrar Nuevo Usuario"
                  : `Editar Usuario: @${targetUser?.username}`}
              </h4>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-gray-400 hover:text-gray-700 rounded-lg cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>

            <form onSubmit={handleSave} className="p-6 space-y-4 text-xs">
              {formError && (
                <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 flex items-start space-x-2">
                  <AlertCircle size={15} className="flex-shrink-0 mt-0.5" />
                  <span className="font-medium">{formError}</span>
                </div>
              )}

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                  Nombre de usuario *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={username}
                  onChange={(e) => {
                    setFormError(null);
                    setUsername(e.target.value);
                  }}
                  placeholder="Ej: maria.ventas"
                  className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white font-medium"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                  Nombre visible (opcional)
                </label>
                <input
                  type="text"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  placeholder="Ej: María Gómez"
                  className="w-full p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white"
                />
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1.5 uppercase tracking-wider text-[11px]">
                  {modalMode === "create"
                    ? "Clave *"
                    : "Nueva clave (dejar vacío para mantener la actual)"}
                </label>
                <PasswordInput
                  required={modalMode === "create"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setFormError(null);
                    setPassword(e.target.value);
                  }}
                  placeholder={modalMode === "create" ? "Mínimo 6 caracteres" : "Sin cambios si queda vacío"}
                  className="p-3 border border-gray-200 rounded-xl outline-none focus:border-black bg-gray-50/40 focus:bg-white font-medium"
                />
              </div>

              <div className="flex items-center justify-end space-x-2.5 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 text-gray-600 font-semibold hover:bg-gray-50 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={isSaving}
                  className="px-5 py-2.5 rounded-xl bg-[#FC7D00] hover:bg-[#e66c00] text-white font-bold uppercase tracking-wider shadow-sm flex items-center space-x-1.5 cursor-pointer disabled:opacity-60"
                >
                  <Check size={14} />
                  <span>
                    {isSaving
                      ? "Guardando..."
                      : modalMode === "create"
                      ? "Crear Usuario"
                      : "Guardar Cambios"}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

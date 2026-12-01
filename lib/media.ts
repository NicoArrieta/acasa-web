import { MediaItem } from "./types";
import { supabase } from "./supabase";
import { getInitialMediaItems, getStoredMedia, saveStoredMedia } from "./store";

async function getDeletedMediaUrls(): Promise<Set<string>> {
  try {
    const { data: pub } = supabase.storage.from("media").getPublicUrl("system/media-deleted.json");
    if (pub?.publicUrl) {
      const res = await fetch(`${pub.publicUrl}?t=${Date.now()}`, { cache: "no-store" });
      if (res.ok) {
        const list = (await res.json()) as string[];
        if (Array.isArray(list)) return new Set(list);
      }
    }
  } catch {}
  return new Set();
}

async function addDeletedMediaUrl(url: string): Promise<void> {
  if (!url) return;
  try {
    const current = await getDeletedMediaUrls();
    current.add(url);
    const blob = new Blob([JSON.stringify(Array.from(current))], { type: "application/json" });
    await supabase.storage.from("media").upload("system/media-deleted.json", blob, {
      contentType: "application/json",
      upsert: true,
      cacheControl: "0",
    });
  } catch (err) {
    console.warn("Error persisting deleted media list:", err);
  }
}

/**
 * Convierte una imagen a formato .webp utilizando el canvas del navegador.
 * Optimiza las dimensiones y comprime con calidad seleccionada.
 */
export async function convertImageToWebP(
  file: File,
  quality = 0.85,
  maxDimension = 2000
): Promise<{ blob: Blob; dataUrl: string; width: number; height: number; fileName: string; sizeBytes: number }> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > maxDimension || height > maxDimension) {
          if (width > height) {
            height = Math.round((height * maxDimension) / width);
            width = maxDimension;
          } else {
            width = Math.round((width * maxDimension) / height);
            height = maxDimension;
          }
        }

        const canvas = document.createElement("canvas");
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) {
          reject(new Error("No se pudo inicializar el motor de renderizado 2D"));
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);

        canvas.toBlob(
          (blob) => {
            if (!blob) {
              reject(new Error("Fallo la conversión de la imagen a WebP"));
              return;
            }
            const cleanBase = file.name
              .replace(/\.[^/.]+$/, "")
              .toLowerCase()
              .replace(/[^a-z0-9_-]/g, "-")
              .replace(/-+/g, "-");
            const newFileName = `${cleanBase}.webp`;
            const dataUrl = canvas.toDataURL("image/webp", quality);

            resolve({
              blob,
              dataUrl,
              width,
              height,
              fileName: newFileName,
              sizeBytes: blob.size,
            });
          },
          "image/webp",
          quality
        );
      };
      img.onerror = () => reject(new Error("No se pudo cargar la imagen para procesar"));
      img.src = e.target?.result as string;
    };
    reader.onerror = () => reject(new Error("Error leyendo el archivo"));
    reader.readAsDataURL(file);
  });
}

/**
 * Sube una imagen convertida a WebP a Supabase Storage y registra su metadata con UUID real.
 */
export async function uploadMediaItem(
  file: File,
  options?: { customName?: string; alt?: string; quality?: number }
): Promise<MediaItem> {
  const { blob, dataUrl, width, height, fileName, sizeBytes } = await convertImageToWebP(
    file,
    options?.quality || 0.85
  );

  const finalName = options?.customName
    ? options.customName.endsWith(".webp")
      ? options.customName
      : `${options.customName}.webp`
    : fileName;
  const initialAlt = options?.alt || finalName.replace(/\.webp$/i, "").replace(/[-_]/g, " ");

  let resolvedId = `med_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
  let finalUrl = dataUrl;

  try {
    const storagePath = `uploads/${Date.now()}_${finalName}`;
    const { data: uploadData, error: uploadErr } = await supabase.storage
      .from("media")
      .upload(storagePath, blob, {
        contentType: "image/webp",
        upsert: true,
      });

    if (!uploadErr && uploadData) {
      const { data: pubData } = supabase.storage.from("media").getPublicUrl(storagePath);
      if (pubData?.publicUrl) {
        finalUrl = pubData.publicUrl;
      }
    }
  } catch (err) {
    console.warn("Storage upload fallback to dataURL:", err);
  }

  let createdAt = new Date().toISOString();
  let updatedAt = createdAt;

  // Sync to Supabase database table & obtain real Postgres UUID
  try {
    const { data: inserted, error: dbErr } = await supabase
      .from("media_library")
      .insert({
        name: finalName,
        alt: initialAlt,
        url: finalUrl,
        size_bytes: sizeBytes,
        width,
        height,
        mime_type: "image/webp",
      })
      .select()
      .single();

    if (!dbErr && inserted) {
      resolvedId = String(inserted.id);
      createdAt = inserted.created_at || createdAt;
      updatedAt = inserted.updated_at || updatedAt;
    } else if (dbErr) {
      console.warn("Supabase DB insert error:", dbErr);
    }
  } catch (dbErr) {
    console.warn("Supabase DB sync error:", dbErr);
  }

  const newItem: MediaItem = {
    id: resolvedId,
    name: finalName,
    alt: initialAlt,
    url: finalUrl,
    sizeBytes,
    width,
    height,
    mimeType: "image/webp",
    createdAt,
    updatedAt,
  };

  // Update local cache
  const stored = getStoredMedia();
  const updatedList = [newItem, ...stored.filter((m) => m.id !== newItem.id && m.url !== newItem.url)];
  saveStoredMedia(updatedList);

  return newItem;
}

/**
 * Obtiene todas las imágenes de la biblioteca desde Supabase + iniciales (sin resucitar eliminadas).
 */
export async function getMediaLibrary(): Promise<MediaItem[]> {
  try {
    const [dbRes, deletedUrls] = await Promise.all([
      supabase.from("media_library").select("*").order("created_at", { ascending: false }),
      getDeletedMediaUrls(),
    ]);

    const remoteItems: MediaItem[] =
      !dbRes.error && Array.isArray(dbRes.data)
        ? dbRes.data.map((d: any) => ({
            id: String(d.id),
            name: d.name || "imagen.webp",
            alt: d.alt || "",
            url: d.url,
            sizeBytes: Number(d.size_bytes) || 0,
            width: Number(d.width) || undefined,
            height: Number(d.height) || undefined,
            mimeType: d.mime_type || "image/webp",
            createdAt: d.created_at || new Date().toISOString(),
            updatedAt: d.updated_at || new Date().toISOString(),
          }))
        : [];

    const remoteUrls = new Set(remoteItems.map((r) => r.url));
    const initialItems = getInitialMediaItems().filter(
      (item) => !remoteUrls.has(item.url) && !deletedUrls.has(item.url)
    );

    const merged = [...remoteItems, ...initialItems];
    saveStoredMedia(merged);
    return merged;
  } catch (err) {
    console.warn("Error fetching remote media library:", err);
  }

  return getStoredMedia();
}

/**
 * Actualiza nombre o texto alt de un item de la biblioteca en Supabase.
 */
export async function updateMediaItem(
  id: string,
  updates: { name?: string; alt?: string }
): Promise<void> {
  const localList = getStoredMedia();
  const target = localList.find((i) => i.id === id);
  const updated = localList.map((item) => {
    if (item.id === id) {
      return {
        ...item,
        name: updates.name !== undefined ? updates.name : item.name,
        alt: updates.alt !== undefined ? updates.alt : item.alt,
        updatedAt: new Date().toISOString(),
      };
    }
    return item;
  });
  saveStoredMedia(updated);

  try {
    const payload = {
      ...(updates.name ? { name: updates.name } : {}),
      ...(updates.alt !== undefined ? { alt: updates.alt } : {}),
      updated_at: new Date().toISOString(),
    };
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (isUuid) {
      await supabase.from("media_library").update(payload).eq("id", id);
    } else if (target?.url) {
      // Si es una imagen inicial sin fila en DB, crear fila para persistir sus metadatos
      await supabase.from("media_library").insert({
        name: updates.name || target.name,
        alt: updates.alt !== undefined ? updates.alt : target.alt,
        url: target.url,
        size_bytes: target.sizeBytes || 0,
        width: target.width,
        height: target.height,
        mime_type: target.mimeType || "image/webp",
      });
    }
  } catch (err) {
    console.warn("Supabase update media error:", err);
  }
}

/**
 * Elimina una imagen de la biblioteca, de la tabla `media_library` y del bucket Storage.
 */
export async function deleteMediaItem(id: string, url: string): Promise<void> {
  const localList = getStoredMedia();
  const filtered = localList.filter((item) => item.id !== id && item.url !== url);
  saveStoredMedia(filtered);

  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);
    if (isUuid) {
      await supabase.from("media_library").delete().eq("id", id);
    } else if (url) {
      await supabase.from("media_library").delete().eq("url", url);
    }

    // Eliminar archivo físico del bucket Storage si pertenece al proyecto
    if (url && url.includes("/storage/v1/object/public/media/")) {
      const storagePath = decodeURIComponent(url.split("/storage/v1/object/public/media/")[1].split("?")[0]);
      if (storagePath && !storagePath.startsWith("system/")) {
        await supabase.storage.from("media").remove([storagePath]);
      }
    }

    await addDeletedMediaUrl(url);
  } catch (err) {
    console.warn("Supabase delete media error:", err);
  }
}

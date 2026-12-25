import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import toast from "react-hot-toast";
import { t } from "../lib/i18n.js";

const MAX_SIZE = 2 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

// Checks an image file before upload. Returns an error message or "".
export const imageError = (file) => {
  if (!IMAGE_TYPES.includes(file.type)) return "Please choose a JPG, PNG or WEBP image";
  if (file.size > MAX_SIZE) return "Image must be smaller than 2 MB";
  return "";
};

// Small round photo picker with preview, used on the sign-up form
export default function AvatarPicker({ file, onChange }) {
  const inputRef = useRef(null);
  const [preview, setPreview] = useState("");

  useEffect(() => {
    if (!file) return setPreview("");
    const url = URL.createObjectURL(file);
    setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);

  const pick = (e) => {
    const chosen = e.target.files?.[0];
    e.target.value = "";
    if (!chosen) return;
    const error = imageError(chosen);
    if (error) return toast.error(t(error));
    onChange(chosen);
  };

  return (
    <div className="flex items-center gap-4">
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        className="flex size-14 shrink-0 items-center justify-center overflow-hidden rounded-full border border-dashed
          border-stone-300 bg-stone-50 text-stone-400 transition hover:border-stone-500 hover:text-stone-600"
        aria-label={t(file ? "Change photo" : "Add a photo")}
      >
        {preview ? <img src={preview} alt="" className="size-full object-cover" /> : <Plus className="size-5" />}
      </button>
      <div className="text-sm leading-tight">
        <p className="font-medium text-stone-800">
          {t(file ? "Photo added" : "Add a photo")}{" "}
          <span className="font-normal text-stone-400">· {t("optional")}</span>
        </p>
        <p className="mt-1 text-xs text-stone-500">
          {t("JPG, PNG or WEBP, up to 2 MB.")}
          {file && (
            <button type="button" onClick={() => onChange(null)} className="ml-2 text-stone-700 underline underline-offset-2">
              {t("Remove")}
            </button>
          )}
        </p>
      </div>
      <input ref={inputRef} type="file" accept={IMAGE_TYPES.join(",")} className="hidden" onChange={pick} />
    </div>
  );
}

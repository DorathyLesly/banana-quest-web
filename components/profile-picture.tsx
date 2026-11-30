"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { setProfileAvatar } from "@/lib/store";
import { useAppDispatch } from "@/lib/store-hooks";

type AvatarProps = { name: string; avatar?: string | null };

export function Avatar({ name, avatar }: AvatarProps) {
  const [failed, setFailed] = useState<string | null>(null);
  return avatar && avatar !== failed
    ? <img className="avatar-image" src={avatar} alt="" onError={() => setFailed(avatar)}/>
    : <>{name.charAt(0).toUpperCase()}</>;
}

async function preparePicture(file: File) {
  if (file.size > 20 * 1024 * 1024) throw new Error("Choose an image smaller than 20 MB.");
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode().catch(() => { throw new Error("This image could not be opened. Try a JPG, PNG, or WebP."); });
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 256;
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser could not prepare the picture.");
    const size = Math.min(image.naturalWidth, image.naturalHeight);
    context.fillStyle = "#fff7d5";
    context.fillRect(0, 0, 256, 256);
    context.drawImage(image, (image.naturalWidth - size) / 2, (image.naturalHeight - size) / 2, size, size, 0, 0, 256, 256);
    return canvas.toDataURL("image/jpeg", 0.85);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function ProfilePicture({ name, avatar, disabled }: AvatarProps & { disabled?: boolean }) {
  const dispatch = useAppDispatch();
  const picker = useRef<HTMLInputElement>(null);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  async function selectPicture(event: ChangeEvent<HTMLInputElement>) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setSaving(true);
    setError(false);
    setMessage("");
    try {
      const picture = await preparePicture(file);
      const response = await fetch("/api/profile-avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatar: picture }),
      });
      const result = await response.json() as { avatar?: string; error?: string };
      if (!response.ok || !result.avatar) throw new Error(result.error || "The picture could not be saved.");
      dispatch(setProfileAvatar(result.avatar));
      setMessage("Profile picture updated.");
    } catch (failure) {
      setError(true);
      setMessage(failure instanceof Error ? failure.message : "The picture could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return <div className="profile-picture">
    <input ref={picker} type="file" accept="image/*" hidden onChange={selectPicture}/>
    <button type="button" className="profile-picture-button" disabled={disabled || saving} onClick={() => picker.current?.click()}>
      <span className="profile-avatar" aria-hidden="true"><Avatar name={name} avatar={avatar}/></span>
      <span>{saving ? "Saving picture..." : "Change profile picture"}</span>
    </button>
    {message && <p className={error ? "alert" : "settings-saved"} role={error ? "alert" : "status"}>{message}</p>}
  </div>;
}

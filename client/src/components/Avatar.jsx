const sizes = {
  sm: "size-8 text-xs",
  md: "size-10 text-sm",
  lg: "size-16 text-lg",
  xl: "size-24 text-2xl",
};

// Profile photo, or the user's initials when there is none
export default function Avatar({ user, src, size = "md", className = "" }) {
  const url = src ?? user?.avatar?.url;
  const initials = (user?.name || "?")
    .split(" ")
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();

  return url ? (
    <img
      src={url}
      alt={user?.name || "Profile photo"}
      className={`${sizes[size]} shrink-0 rounded-full object-cover ${className}`}
    />
  ) : (
    <span
      aria-hidden="true"
      className={`${sizes[size]} inline-flex shrink-0 items-center justify-center rounded-full bg-stone-200 font-medium text-stone-700 ${className}`}
    >
      {initials}
    </span>
  );
}

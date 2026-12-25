import Spinner from "./Spinner.jsx";

const variants = {
  primary: "bg-teal-700 text-white hover:bg-teal-800",
  secondary: "border border-stone-300 bg-white text-stone-900 hover:border-stone-400 hover:bg-stone-50",
  danger: "bg-red-700 text-white hover:bg-red-800",
  ghost: "text-stone-600 hover:bg-stone-100 hover:text-stone-900",
};

const sizes = {
  sm: "h-8 px-3 text-[13px]",
  md: "h-10 px-4 text-sm",
  lg: "h-11 px-5 text-sm",
  xl: "h-14 px-6 text-base", // shop-floor buttons
};

export default function Button({
  children,
  variant = "primary",
  size = "md",
  loading = false,
  className = "",
  type = "button",
  ...props
}) {
  return (
    <button
      type={type}
      disabled={loading || props.disabled}
      className={`inline-flex items-center justify-center gap-2 rounded-md font-medium whitespace-nowrap
        transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700
        disabled:cursor-not-allowed disabled:opacity-50 ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading && <Spinner className="size-3.5" />}
      {children}
    </button>
  );
}

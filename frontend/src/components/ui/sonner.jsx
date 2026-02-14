import { useTheme } from "next-themes"
import { Toaster as Sonner, toast } from "sonner"

const Toaster = ({
  ...props
}) => {
  const { theme = "system" } = useTheme()

  return (
    <Sonner
      theme={theme}
      className="toaster group"
      toastOptions={{
        classNames: {
          toast:
            "group toast group-[.toaster]:bg-background group-[.toaster]:text-foreground group-[.toaster]:border-border group-[.toaster]:shadow-lg",
          description: "group-[.toast]:text-muted-foreground",
          actionButton:
            "group-[.toast]:bg-primary group-[.toast]:text-primary-foreground",
          cancelButton:
            "group-[.toast]:bg-muted group-[.toast]:text-muted-foreground",
          success: "group-[.toaster]:bg-green-500/20 group-[.toaster]:text-green-400 group-[.toaster]:border-green-500/50",
          error: "group-[.toaster]:bg-red-500/20 group-[.toaster]:text-red-400 group-[.toaster]:border-red-500/50",
          warning: "group-[.toaster]:bg-yellow-500/20 group-[.toaster]:text-yellow-400 group-[.toaster]:border-yellow-500/50",
          info: "group-[.toaster]:bg-cyan-500/20 group-[.toaster]:text-cyan-400 group-[.toaster]:border-cyan-500/50",
        },
      }}
      {...props} />
  );
}

export { Toaster, toast }

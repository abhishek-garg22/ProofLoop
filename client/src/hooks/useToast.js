import { useContext } from "react";
import { ToastContext } from "../context/ToastContext";

// const toast = useToast();  toast.success("Job published");  toast.error("Something went wrong");
export function useToast() {
  const context = useContext(ToastContext);

  if (!context) {
    throw new Error("useToast must be used inside <ToastProvider>");
  }

  return context;
}

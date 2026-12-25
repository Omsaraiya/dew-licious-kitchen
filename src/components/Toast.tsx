import { AlertCircle, CheckCircle2, X } from "lucide-react";

export interface ToastMessage {
  type: "success" | "error";
  text: string;
}

export function Toast({ message, onClose }: { message: ToastMessage; onClose: () => void }) {
  const Icon = message.type === "success" ? CheckCircle2 : AlertCircle;
  return (
    <div className={`toast toast-${message.type}`} role="status">
      <Icon size={20} />
      <span>{message.text}</span>
      <button className="toast-close" aria-label="Dismiss message" onClick={onClose}><X size={17} /></button>
    </div>
  );
}

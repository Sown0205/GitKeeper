import { useState } from "react";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

/** A remove button that asks first. `onConfirm` resolves true when the item is gone. */
const ConfirmDelete = ({ title, description, action, label, onConfirm }) => {
  const [open, setOpen] = useState(false);
  const [working, setWorking] = useState(false);

  const confirm = async () => {
    setWorking(true);
    const done = await onConfirm();
    setWorking(false);
    if (done) setOpen(false);
  };

  return (
    <AlertDialog open={open} onOpenChange={(next) => !working && setOpen(next)}>
      <AlertDialogTrigger asChild>
        <button type="button" aria-label={label} className="gk-button gk-button-small gk-button-quiet">Remove</button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel disabled={working}>Keep it</AlertDialogCancel>
          <button type="button" onClick={confirm} disabled={working} className="gk-button gk-button-small gk-button-danger">
            {working ? "Removing…" : action}
          </button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
};

export default ConfirmDelete;

"use client";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { deleteCustomerAddress } from "@/lib/data/customer";
import { HttpTypes } from "@medusajs/types";
import { IconEdit, IconMapPin, IconPlus, IconTrash } from "@tabler/icons-react";
import { useState, useTransition } from "react";
import { AddressForm, type CountryOption } from "./address-form";
import { AddressLines } from "./address-lines";
import { FormMessage } from "./form-message";

interface AddressBookProps {
  addresses: HttpTypes.StoreCustomerAddress[];
  countries: CountryOption[];
  defaultCountryCode: string;
}

export function AddressBook({
  addresses,
  countries,
  defaultCountryCode,
}: AddressBookProps) {
  // null: list view, "new": empty form, otherwise the address being edited
  const [editing, setEditing] = useState<
    HttpTypes.StoreCustomerAddress | "new" | null
  >(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [isDeleting, startDelete] = useTransition();

  const askDelete = (id: string) => {
    setDeleteError(null);
    setDeletingId(id);
  };

  const confirmDelete = (e: React.MouseEvent) => {
    // Keep the dialog open until the backend has answered
    e.preventDefault();
    if (!deletingId) return;

    startDelete(async () => {
      try {
        const result = await deleteCustomerAddress(deletingId);
        if (result.success) {
          setDeletingId(null);
        } else {
          setDeleteError(result.error);
        }
      } catch {
        setDeleteError("We couldn't reach the store. Please try again.");
      }
    });
  };

  return (
    <div className="space-y-8">
      {/* Title */}
      <div className="pb-4 border-b border-hairline-soft flex items-center justify-between gap-4">
        <div>
          <h1 className="text-4xl font-display uppercase tracking-wider text-ink dark:text-canvas">
            Addresses
          </h1>
          <p className="text-xs text-mute mt-1 font-sans">
            Manage your saved shipping and billing addresses.
          </p>
        </div>
        {!editing && (
          <Button
            onClick={() => setEditing("new")}
            className="rounded-full bg-ink hover:bg-charcoal text-canvas px-4 py-2 text-xs font-semibold uppercase tracking-wider border-none h-10 cursor-pointer font-sans flex items-center gap-1.5"
          >
            <IconPlus size={14} />
            <span>Add New Address</span>
          </Button>
        )}
      </div>

      {editing ? (
        <AddressForm
          address={editing === "new" ? null : editing}
          countries={countries}
          defaultCountryCode={defaultCountryCode}
          onClose={() => setEditing(null)}
        />
      ) : (
        /* Addresses Grid List */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {addresses.map((address) => (
            <div
              key={address.id}
              className="bg-canvas dark:bg-zinc-950 border border-hairline-soft rounded-xl p-5 space-y-4 flex flex-col justify-between"
            >
              {/* Card content address details */}
              <div className="space-y-3">
                {(address.is_default_shipping ||
                  address.is_default_billing) && (
                  <div className="flex flex-wrap gap-2">
                    {address.is_default_shipping && (
                      <span className="inline-block text-[8px] font-bold uppercase tracking-wider text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full border border-emerald-100 font-sans">
                        Default Shipping
                      </span>
                    )}
                    {address.is_default_billing && (
                      <span className="inline-block text-[8px] font-bold uppercase tracking-wider text-blue-600 bg-blue-50 px-2 py-0.5 rounded-full border border-blue-100 font-sans">
                        Default Billing
                      </span>
                    )}
                  </div>
                )}

                <AddressLines address={address} />
              </div>

              {/* Action buttons (Edit/Delete) */}
              <div className="flex items-center gap-4 pt-3 border-t border-hairline-soft/60">
                <button
                  type="button"
                  onClick={() => setEditing(address)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-mute hover:text-ink dark:hover:text-canvas transition-colors font-sans cursor-pointer"
                >
                  <IconEdit size={14} />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => askDelete(address.id)}
                  className="flex items-center gap-1.5 text-xs font-semibold text-sale hover:text-red-700 transition-colors font-sans cursor-pointer"
                >
                  <IconTrash size={14} />
                  <span>Delete</span>
                </button>
              </div>
            </div>
          ))}

          {/* Dotted empty placeholder to quickly add card */}
          <div
            onClick={() => setEditing("new")}
            className="border-2 border-dashed border-hairline-soft hover:border-ink dark:hover:border-canvas rounded-xl p-6 flex flex-col items-center justify-center text-center cursor-pointer transition-colors text-mute hover:text-ink dark:hover:text-canvas gap-2 py-10"
          >
            <IconMapPin size={24} className="opacity-60" />
            <div className="space-y-0.5">
              <p className="text-xs font-bold font-sans">Add new address</p>
              <p className="text-[10px] opacity-75 font-sans leading-tight">
                Make checking out faster
              </p>
            </div>
            <Button
              type="button"
              className="mt-2 rounded-full h-8 px-4 text-[10px] font-bold uppercase tracking-wider bg-ink hover:bg-charcoal text-canvas border-none"
            >
              Add Address
            </Button>
          </div>
        </div>
      )}

      <AlertDialog
        open={deletingId !== null}
        onOpenChange={(open) => {
          if (!open && !isDeleting) setDeletingId(null);
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Delete this address?</AlertDialogTitle>
            <AlertDialogDescription>
              It will be removed from your address book. Orders you have already
              placed are not affected.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <FormMessage
            message={deleteError ? { type: "error", text: deleteError } : null}
          />
          <AlertDialogFooter>
            <AlertDialogCancel disabled={isDeleting} className="rounded-full">
              Cancel
            </AlertDialogCancel>
            <AlertDialogAction
              variant="destructive"
              disabled={isDeleting}
              onClick={confirmDelete}
              className="rounded-full"
            >
              {isDeleting ? "Deleting..." : "Delete"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

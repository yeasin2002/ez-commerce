import { Button, Text } from "@medusajs/ui";
import { useMutation } from "@tanstack/react-query";
import { useRef } from "react";
import { fetchAdmin } from "../lib/client";

const TYPES = ["image/jpeg", "image/png", "image/webp", "image/avif"];
const MAX_MB = 5;

const uploadImage = async (file: File) => {
  if (!TYPES.includes(file.type)) throw new Error("Choose a JPG, PNG, WebP or AVIF image");
  if (file.size > MAX_MB * 1024 * 1024) throw new Error(`Choose an image of ${MAX_MB} MB or less`);
  const body = new FormData();
  body.append("files", file);
  const { files } = await fetchAdmin<{ files: { url: string }[] }>("/admin/uploads", {
    method: "POST",
    body,
  });
  return files[0].url;
};

type ImageFieldProps = {
  id: string;
  label: string;
  value: string;
  describedBy?: string;
  onChange: (url: string) => void;
};

export const ImageField = ({ id, label, value, describedBy, onChange }: ImageFieldProps) => {
  const input = useRef<HTMLInputElement>(null);
  const upload = useMutation({ mutationFn: uploadImage, onSuccess: onChange });

  return (
    <div>
      <div className="flex flex-wrap items-center gap-3">
        {value && (
          <img
            src={value}
            alt={`Current: ${label}`}
            className="h-20 w-28 rounded-md border object-cover"
          />
        )}
        <input
          ref={input}
          type="file"
          accept={TYPES.join(",")}
          aria-label={label}
          tabIndex={-1}
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Lets the same file be chosen again after an error
            event.target.value = "";
            if (file) upload.mutate(file);
          }}
        />
        <Button
          id={id}
          type="button"
          size="small"
          variant="secondary"
          isLoading={upload.isPending}
          aria-describedby={describedBy}
          onClick={() => input.current?.click()}
        >
          {value ? "Replace image" : "Upload image"}
        </Button>
        {value && (
          <Button type="button" size="small" variant="transparent" onClick={() => onChange("")}>
            Remove
          </Button>
        )}
      </div>
      {upload.isError && (
        <Text size="small" role="alert" className="mt-1 text-ui-fg-error">
          {upload.error.message}
        </Text>
      )}
    </div>
  );
};

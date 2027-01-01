import { ArrowDownMini, ArrowUpMini, Plus, Trash } from "@medusajs/icons";
import {
  Button,
  Container,
  Heading,
  IconButton,
  Input,
  Label,
  Select,
  StatusBadge,
  Text,
  Textarea,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { storeContentSchemas, VALUE_PROP_ICONS } from "../../utils/store-content";
import { fetchAdmin } from "../lib/client";
import type { Field, SectionForm } from "../lib/store-content-form";
import { ImageField } from "./image-field";

type Item = Record<string, string>;
type Value = Record<string, string | Item[]>;
type Saved = { value: Value };

const emptyItem = (fields: Field[]): Item =>
  Object.fromEntries(
    fields.map(({ name, type }) => [name, type === "icon" ? VALUE_PROP_ICONS[0] : ""])
  );

type StoreContentSectionProps = {
  form: SectionForm;
  initialValue: Value;
  initiallyEdited: boolean;
};

export const StoreContentSection = ({
  form: { section, title, description, fields, items },
  initialValue,
  initiallyEdited,
}: StoreContentSectionProps) => {
  const prompt = usePrompt();
  const [saved, setSaved] = useState(initialValue);
  const [value, setValue] = useState(initialValue);
  const [edited, setEdited] = useState(initiallyEdited);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const isChanged = JSON.stringify(value) !== JSON.stringify(saved);

  const apply = (result: Saved, isEdited: boolean) => {
    setSaved(result.value);
    setValue(result.value);
    setEdited(isEdited);
    setErrors({});
  };

  const save = useMutation({
    mutationFn: (body: unknown) =>
      fetchAdmin<Saved>(`/admin/store-content/${section}`, {
        method: "POST",
        body: JSON.stringify(body),
      }),
    onSuccess: (result) => {
      apply(result, true);
      toast.success(`${title} saved`, { description: "The store shows it within a minute or two." });
    },
    onError: (error) => toast.error(`${title} not saved`, { description: error.message }),
  });

  const reset = useMutation({
    mutationFn: () =>
      fetchAdmin<Saved>(`/admin/store-content/${section}`, { method: "DELETE" }),
    onSuccess: (result) => {
      apply(result, false);
      toast.success(`${title} reset to default`);
    },
    onError: (error) => toast.error(`${title} not reset`, { description: error.message }),
  });
  const isBusy = save.isPending || reset.isPending;

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = storeContentSchemas[section].safeParse(value);
    if (result.success) {
      setErrors({});
      save.mutate(result.data);
      return;
    }
    const found: Record<string, string> = {};
    for (const { path, message } of result.error.issues) found[path.join(".")] ??= message;
    setErrors(found);
    toast.error(`${title} not saved`, { description: "Check the fields marked in red." });
  };

  const handleReset = async () => {
    const confirmed = await prompt({
      title: `Reset "${title}" to default?`,
      description: "Your texts and images of this section will be removed.",
      confirmText: "Reset",
    });
    if (confirmed) reset.mutate();
  };

  const list = (value.items ?? []) as Item[];
  const setList = (next: Item[]) => {
    // Errors belong to positions, which may have changed
    setErrors({});
    setValue({ ...value, items: next });
  };
  const move = (index: number, to: number) => {
    const next = [...list];
    next.splice(to, 0, ...next.splice(index, 1));
    setList(next);
  };

  const renderFields = (
    all: Field[],
    values: Record<string, unknown>,
    path: string,
    onChange: (name: string, next: string) => void
  ) => (
    <div className="grid gap-4 md:grid-cols-2">
      {all.map((field) => (
        <FieldInput
          key={field.name}
          field={field}
          id={`${section}.${path}${field.name}`}
          value={(values[field.name] as string | undefined) ?? ""}
          error={errors[`${path}${field.name}`]}
          onChange={(next) => onChange(field.name, next)}
        />
      ))}
    </div>
  );

  return (
    <Container className="p-0">
      <details>
        <summary className="cursor-pointer px-6 py-4">
          <div className="inline-flex flex-wrap items-center gap-2 align-middle">
            <Heading level="h2">{title}</Heading>
            <StatusBadge color={isChanged ? "orange" : edited ? "green" : "grey"}>
              {isChanged ? "Not saved yet" : edited ? "Edited" : "Default"}
            </StatusBadge>
          </div>
          <Text size="small" className="text-ui-fg-subtle">
            {description}
          </Text>
        </summary>

        <form noValidate onSubmit={handleSubmit} className="flex flex-col gap-6 border-t px-6 py-4">
          {fields.length > 0 &&
            renderFields(fields, value, "", (name, next) => setValue({ ...value, [name]: next }))}

          {items && (
            <div className="flex flex-col gap-4">
              {list.map((item, index) => {
                const name = `${items.label} ${index + 1}`;
                return (
                  <fieldset key={index} className="rounded-lg border p-4">
                    <legend className="sr-only">{name}</legend>
                    <div className="mb-3 flex items-center justify-between gap-2">
                      <Text size="small" weight="plus" aria-hidden>
                        {name}
                      </Text>
                      <div className="flex gap-1">
                        <IconButton
                          type="button"
                          size="small"
                          variant="transparent"
                          aria-label={`Move ${name} up`}
                          disabled={index === 0}
                          onClick={() => move(index, index - 1)}
                        >
                          <ArrowUpMini />
                        </IconButton>
                        <IconButton
                          type="button"
                          size="small"
                          variant="transparent"
                          aria-label={`Move ${name} down`}
                          disabled={index === list.length - 1}
                          onClick={() => move(index, index + 1)}
                        >
                          <ArrowDownMini />
                        </IconButton>
                        <IconButton
                          type="button"
                          size="small"
                          variant="transparent"
                          aria-label={`Remove ${name}`}
                          disabled={list.length === 1}
                          onClick={() => setList(list.filter((_, i) => i !== index))}
                        >
                          <Trash />
                        </IconButton>
                      </div>
                    </div>
                    {renderFields(items.fields, item, `items.${index}.`, (field, next) =>
                      setValue({
                        ...value,
                        items: list.map((old, i) => (i === index ? { ...old, [field]: next } : old)),
                      })
                    )}
                  </fieldset>
                );
              })}
              <Button
                type="button"
                size="small"
                variant="secondary"
                className="self-start"
                disabled={list.length >= items.max}
                onClick={() => setList([...list, emptyItem(items.fields)])}
              >
                <Plus /> Add {items.label.toLowerCase()}
              </Button>
            </div>
          )}

          <div className="flex flex-wrap justify-end gap-2">
            <Button
              type="button"
              size="small"
              variant="secondary"
              disabled={isBusy || !edited}
              onClick={handleReset}
            >
              Reset to default
            </Button>
            <Button
              type="submit"
              size="small"
              isLoading={save.isPending}
              disabled={isBusy || !isChanged}
            >
              Save
            </Button>
          </div>
        </form>
      </details>
    </Container>
  );
};

type FieldInputProps = {
  field: Field;
  id: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
};

const FieldInput = ({ field, id, value, error, onChange }: FieldInputProps) => {
  const { label, type, hint } = field;
  const noteId = `${id}-note`;
  const describedBy = error || hint ? noteId : undefined;
  const shared = {
    id,
    value,
    "aria-invalid": !!error,
    "aria-describedby": describedBy,
    onChange: (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      onChange(event.target.value),
  };

  return (
    <div className={type === "textarea" || type === "image" ? "md:col-span-2" : undefined}>
      <Label htmlFor={id} size="small" weight="plus" className="mb-1 block">
        {label}
      </Label>
      {type === "image" ? (
        <ImageField
          id={id}
          label={label}
          value={value}
          describedBy={describedBy}
          onChange={onChange}
        />
      ) : type === "icon" ? (
        <Select value={value} onValueChange={onChange}>
          <Select.Trigger id={id} aria-describedby={describedBy}>
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            {VALUE_PROP_ICONS.map((icon) => (
              <Select.Item key={icon} value={icon}>
                <span className="capitalize">{icon}</span>
              </Select.Item>
            ))}
          </Select.Content>
        </Select>
      ) : type === "textarea" ? (
        <Textarea rows={3} {...shared} />
      ) : (
        <Input {...shared} />
      )}
      {(error || hint) && (
        <Text
          id={noteId}
          size="xsmall"
          className={`mt-1 ${error ? "text-ui-fg-error" : "text-ui-fg-subtle"}`}
        >
          {error ?? hint}
        </Text>
      )}
    </div>
  );
};

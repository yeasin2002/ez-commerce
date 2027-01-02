import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Gift } from "@medusajs/icons";
import { Button, Container, Heading, Input, Label, Switch, Text, toast } from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { LoyaltySettings, loyaltySettingsSchema } from "../../../utils/loyalty";
import { fetchAdmin } from "../../lib/client";

type NumberSetting = Exclude<keyof LoyaltySettings, "is_enabled">;

const FIELDS: { name: NumberSetting; label: string; hint: string }[] = [
  {
    name: "spend_per_point",
    label: "Amount for 1 point (৳)",
    hint: "With 100, a customer who pays ৳1,000 for products gets 10 points.",
  },
  {
    name: "point_value",
    label: "Value of 1 point (৳)",
    hint: "The discount a customer gets for each point.",
  },
  {
    name: "min_redeem_points",
    label: "Smallest number of points to spend",
    hint: "Customers can make a voucher when they have this many points.",
  },
  {
    name: "referral_points",
    label: "Points for inviting a friend",
    hint: "Both people get these points. Use 0 to switch invitations off.",
  },
  {
    name: "referral_min_order",
    label: "Smallest first order of the friend (৳)",
    hint: "The friend must receive and keep products worth this much.",
  },
];

const SettingsForm = ({ program }: { program: LoyaltySettings }) => {
  const queryClient = useQueryClient();
  const [isEnabled, setIsEnabled] = useState(program.is_enabled);
  const [values, setValues] = useState(
    () =>
      Object.fromEntries(FIELDS.map(({ name }) => [name, String(program[name])])) as Record<
        NumberSetting,
        string
      >
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  const save = useMutation({
    mutationFn: (body: LoyaltySettings) =>
      fetchAdmin("/admin/loyalty", { method: "POST", body: JSON.stringify(body) }),
    onSuccess: () => {
      toast.success("Loyalty settings saved");
      return queryClient.invalidateQueries({ queryKey: ["loyalty"] });
    },
    onError: (error) => toast.error("Settings not saved", { description: error.message }),
  });

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const numbers = FIELDS.map(({ name }) => [
      name,
      values[name].trim() ? Number(values[name]) : undefined,
    ]);
    const result = loyaltySettingsSchema.safeParse({
      is_enabled: isEnabled,
      ...Object.fromEntries(numbers),
    });
    setErrors(
      Object.fromEntries(
        (result.error?.issues ?? []).map(({ path, message }) => [String(path[0]), message])
      )
    );
    if (result.success) save.mutate(result.data);
  };

  return (
    <form onSubmit={handleSubmit} noValidate className="space-y-6 px-6 py-4">
      <div className="flex items-center gap-3">
        <Switch id="is_enabled" checked={isEnabled} onCheckedChange={setIsEnabled} />
        <Label htmlFor="is_enabled">Customers can earn and spend points</Label>
      </div>
      {FIELDS.map(({ name, label, hint }) => (
        <div key={name} className="max-w-md space-y-1">
          <Label htmlFor={name}>{label}</Label>
          <Input
            id={name}
            type="number"
            inputMode="numeric"
            value={values[name]}
            onChange={(event) => setValues({ ...values, [name]: event.target.value })}
            aria-invalid={!!errors[name]}
            aria-describedby={`${name}-hint`}
          />
          <Text id={`${name}-hint`} size="small" className="text-ui-fg-subtle">
            {errors[name] ? <span className="text-ui-fg-error">{errors[name]}</span> : hint}
          </Text>
        </div>
      ))}
      <Button type="submit" isLoading={save.isPending}>
        Save
      </Button>
    </form>
  );
};

const LoyaltyPage = () => {
  const { data, isError } = useQuery({
    queryKey: ["loyalty"],
    queryFn: () => fetchAdmin<{ program: LoyaltySettings }>("/admin/loyalty"),
  });

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading>Loyalty</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          Customers with an account get points when an order is delivered, and swap them for a
          voucher. Only orders placed after you switch this on count. To see or correct the points
          of one person, open that customer.
        </Text>
      </div>
      {data ? (
        <SettingsForm program={data.program} />
      ) : (
        <Text size="small" className="px-6 py-4" role={isError ? "alert" : "status"}>
          {isError ? "Failed to load the settings." : "Loading..."}
        </Text>
      )}
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Loyalty",
  icon: Gift,
  rank: 6,
});

export default LoyaltyPage;

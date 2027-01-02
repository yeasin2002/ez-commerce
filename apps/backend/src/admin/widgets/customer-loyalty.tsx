import { defineWidgetConfig } from "@medusajs/admin-sdk";
import type { AdminCustomer, DetailWidgetProps } from "@medusajs/framework/types";
import { Button, Container, Heading, Input, Label, Table, Text, toast } from "@medusajs/ui";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import type { LoyaltyEntryType } from "../../utils/loyalty";
import { fetchAdmin } from "../lib/client";

type Loyalty = {
  balance: number;
  entries: {
    id: string;
    type: LoyaltyEntryType;
    points: number;
    note: string | null;
    order_display_id: number | null;
    created_at: string;
  }[];
};

const REASONS: Record<LoyaltyEntryType, string> = {
  earned: "Order",
  redeemed: "Swapped for a voucher",
  voucher_returned: "Voucher of a cancelled order",
  referral: "Invitation",
  adjusted: "Correction",
};

const CustomerLoyalty = ({ data: customer }: DetailWidgetProps<AdminCustomer>) => {
  const queryClient = useQueryClient();
  const url = `/admin/customers/${customer.id}/loyalty`;
  const queryKey = ["customer-loyalty", customer.id];
  const [points, setPoints] = useState("");
  const [note, setNote] = useState("");

  const { data, isError } = useQuery({
    queryKey,
    queryFn: () => fetchAdmin<Loyalty>(url),
    enabled: customer.has_account,
  });

  const adjust = useMutation({
    mutationFn: () =>
      fetchAdmin<Loyalty>(url, {
        method: "POST",
        body: JSON.stringify({ points: Number(points), note }),
      }),
    onSuccess: (result) => {
      queryClient.setQueryData(queryKey, result);
      setPoints("");
      setNote("");
      toast.success("Points changed");
    },
    onError: (error) => toast.error("Points not changed", { description: error.message }),
  });

  // Guests can't have points
  if (!customer.has_account) return null;

  return (
    <Container className="divide-y p-0">
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">Loyalty points</Heading>
        {data && <Text weight="plus">{data.balance} points</Text>}
      </div>
      {isError && (
        <Text size="small" className="px-6 py-4" role="alert">
          Failed to load the points.
        </Text>
      )}
      {data && (
        <form
          className="flex flex-wrap items-end gap-3 px-6 py-4"
          onSubmit={(event) => {
            event.preventDefault();
            adjust.mutate();
          }}
        >
          <div className="w-32 space-y-1">
            <Label htmlFor="loyalty-points">Add points</Label>
            <Input
              id="loyalty-points"
              type="number"
              step={1}
              required
              placeholder="-10 or 10"
              value={points}
              onChange={(event) => setPoints(event.target.value)}
            />
          </div>
          <div className="min-w-48 flex-1 space-y-1">
            <Label htmlFor="loyalty-note">Reason (the customer may see it)</Label>
            <Input
              id="loyalty-note"
              required
              value={note}
              onChange={(event) => setNote(event.target.value)}
            />
          </div>
          <Button type="submit" variant="secondary" isLoading={adjust.isPending}>
            Save
          </Button>
        </form>
      )}
      {!!data?.entries.length && (
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Date</Table.HeaderCell>
              <Table.HeaderCell>Reason</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Points</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>
            {data.entries.map((entry) => (
              <Table.Row key={entry.id}>
                <Table.Cell>{new Date(entry.created_at).toLocaleDateString()}</Table.Cell>
                <Table.Cell className="whitespace-normal">
                  {REASONS[entry.type]}
                  {entry.order_display_id && ` #${entry.order_display_id}`}
                  {entry.note && `: ${entry.note}`}
                </Table.Cell>
                <Table.Cell className="text-right">
                  {entry.points > 0 ? `+${entry.points}` : entry.points}
                </Table.Cell>
              </Table.Row>
            ))}
          </Table.Body>
        </Table>
      )}
    </Container>
  );
};

export const config = defineWidgetConfig({ zone: "customer.details.after" });

export default CustomerLoyalty;

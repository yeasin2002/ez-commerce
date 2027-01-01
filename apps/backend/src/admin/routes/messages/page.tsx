import { defineRouteConfig } from "@medusajs/admin-sdk";
import { Envelope } from "@medusajs/icons";
import {
  Button,
  Container,
  Drawer,
  Heading,
  Select,
  StatusBadge,
  Table,
  Text,
  toast,
} from "@medusajs/ui";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { fetchAdmin } from "../../lib/client";

type Status = "new" | "resolved";

type Message = {
  id: string;
  name: string;
  email: string;
  message: string;
  status: Status;
  created_at: string;
};

type MessagesResponse = { messages: Message[]; count: number };

const PAGE_SIZE = 20;
const STATUS_COLORS = { new: "orange", resolved: "green" } as const;

const replyLink = ({ name, email, message }: Message) => {
  const quote = message
    .slice(0, 1000)
    .split("\n")
    .map((line) => `> ${line}`)
    .join("\n");
  const subject = encodeURIComponent("Your message to our store");
  const body = encodeURIComponent(`Hi ${name},\n\n\n\n${quote}`);
  return `mailto:${encodeURIComponent(email)}?subject=${subject}&body=${body}`;
};

const MessagesPage = () => {
  const queryClient = useQueryClient();
  const [status, setStatus] = useState<Status | "all">("new");
  const [page, setPage] = useState(0);
  const [opened, setOpened] = useState<Message | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["contact-messages", status, page],
    queryFn: () => {
      const params = new URLSearchParams({
        limit: String(PAGE_SIZE),
        offset: String(page * PAGE_SIZE),
        ...(status === "all" ? {} : { status }),
      });
      return fetchAdmin<MessagesResponse>(`/admin/contact-messages?${params}`);
    },
    placeholderData: keepPreviousData,
  });
  const count = data?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));

  // The last message of a page may have moved to another status
  if (data && page >= pageCount) setPage(pageCount - 1);

  const change = useMutation({
    mutationFn: (message: { id: string; status: Status }) =>
      fetchAdmin(`/admin/contact-messages/${message.id}`, {
        method: "POST",
        body: JSON.stringify({ status: message.status }),
      }),
    onSuccess: (_, message) => {
      toast.success(message.status === "resolved" ? "Message resolved" : "Message reopened");
      setOpened(null);
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ["contact-messages"] }),
  });

  const renderRows = () => {
    if (!data?.messages.length) {
      return (
        <Table.Row>
          <td colSpan={4} className="h-32 text-center text-ui-fg-subtle">
            {isLoading ? (
              "Loading messages..."
            ) : isError ? (
              <div role="alert" className="flex items-center justify-center gap-2 text-ui-fg-error">
                Failed to load messages.
                <Button size="small" variant="secondary" onClick={() => refetch()}>
                  Retry
                </Button>
              </div>
            ) : status === "all" ? (
              "No messages yet."
            ) : (
              `No ${status} messages.`
            )}
          </td>
        </Table.Row>
      );
    }
    return data.messages.map((message) => (
      <Table.Row key={message.id}>
        <Table.Cell className="max-w-md py-4">
          <Text size="small" weight="plus" className="truncate">
            {message.name}
          </Text>
          <Text size="small" className="truncate text-ui-fg-subtle">
            {message.message}
          </Text>
        </Table.Cell>
        <Table.Cell>{new Date(message.created_at).toLocaleString()}</Table.Cell>
        <Table.Cell>
          <StatusBadge color={STATUS_COLORS[message.status]}>
            <span className="capitalize">{message.status}</span>
          </StatusBadge>
        </Table.Cell>
        <Table.Cell className="text-right">
          <Button
            size="small"
            variant="secondary"
            aria-label={`Open the message from ${message.name}`}
            onClick={() => setOpened(message)}
          >
            Open
          </Button>
        </Table.Cell>
      </Table.Row>
    ));
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Messages</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Sent with the contact form of the store
          </Text>
        </div>
        <Select
          size="small"
          value={status}
          onValueChange={(value) => {
            setStatus(value as Status | "all");
            setPage(0);
          }}
        >
          <Select.Trigger className="w-40" aria-label="Filter by status">
            <Select.Value />
          </Select.Trigger>
          <Select.Content>
            <Select.Item value="new">New</Select.Item>
            <Select.Item value="resolved">Resolved</Select.Item>
            <Select.Item value="all">All</Select.Item>
          </Select.Content>
        </Select>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Message</Table.HeaderCell>
              <Table.HeaderCell>Received</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell className="text-right">Actions</Table.HeaderCell>
            </Table.Row>
          </Table.Header>
          <Table.Body>{renderRows()}</Table.Body>
        </Table>
      </div>

      {count > PAGE_SIZE && (
        <Table.Pagination
          count={count}
          pageSize={PAGE_SIZE}
          pageIndex={page}
          pageCount={pageCount}
          canPreviousPage={page > 0}
          canNextPage={page < pageCount - 1}
          previousPage={() => setPage(page - 1)}
          nextPage={() => setPage(page + 1)}
        />
      )}

      <Drawer open={!!opened} onOpenChange={(open) => !open && setOpened(null)}>
        {opened && (
          <Drawer.Content>
            <Drawer.Header>
              <Drawer.Title>{opened.name}</Drawer.Title>
              <Drawer.Description>
                {opened.email} · {new Date(opened.created_at).toLocaleString()}
              </Drawer.Description>
            </Drawer.Header>
            <Drawer.Body className="overflow-y-auto">
              <Text className="whitespace-pre-line break-words">{opened.message}</Text>
            </Drawer.Body>
            <Drawer.Footer>
              <Button
                variant="secondary"
                isLoading={change.isPending}
                onClick={() =>
                  change.mutate({
                    id: opened.id,
                    status: opened.status === "new" ? "resolved" : "new",
                  })
                }
              >
                {opened.status === "new" ? "Mark resolved" : "Reopen"}
              </Button>
              <Button asChild>
                <a href={replyLink(opened)}>Reply by email</a>
              </Button>
            </Drawer.Footer>
          </Drawer.Content>
        )}
      </Drawer>
    </Container>
  );
};

export const config = defineRouteConfig({
  label: "Messages",
  icon: Envelope,
  rank: 3,
});

export default MessagesPage;

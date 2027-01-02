import {
  Button,
  Container,
  Drawer,
  Heading,
  Input,
  Label,
  StatusBadge,
  Table,
  Text,
  Textarea,
  toast,
  usePrompt,
} from "@medusajs/ui";
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { fetchAdmin } from "../lib/client";

type Newsletter = {
  id: string;
  subject: string;
  body: string;
  status: "draft" | "sending" | "sent";
  created_at: string;
  total: number;
  sent: number;
  failed: number;
};

type NewslettersResponse = { newsletters: Newsletter[]; count: number; email_enabled: boolean };
type Draft = { id?: string; subject: string; body: string };

const PAGE_SIZE = 10;
const QUERY_KEY = ["newsletters"];
const STATUS_COLORS = { draft: "grey", sending: "orange", sent: "green" } as const;

const post = <T,>(path: string, body: object = {}) =>
  fetchAdmin<T>(`/admin/newsletters${path}`, { method: "POST", body: JSON.stringify(body) });

const Editor = ({
  newsletter,
  emailEnabled,
  onClose,
}: {
  newsletter?: Newsletter;
  emailEnabled: boolean;
  onClose: () => void;
}) => {
  const queryClient = useQueryClient();
  const prompt = usePrompt();
  const [saved, setSaved] = useState<Draft>({
    id: newsletter?.id,
    subject: newsletter?.subject ?? "",
    body: newsletter?.body ?? "",
  });
  const [subject, setSubject] = useState(saved.subject);
  const [body, setBody] = useState(saved.body);
  const [testEmail, setTestEmail] = useState("");
  const isDraft = !newsletter || newsletter.status === "draft";
  const isChanged = subject !== saved.subject || body !== saved.body;
  const isComplete = !!subject.trim() && !!body.trim();

  // Tests and real emails always use the text on the screen
  const save = async () => {
    if (saved.id && !isChanged) return saved.id;
    const { newsletter: result } = await post<{ newsletter: Newsletter }>(
      saved.id ? `/${saved.id}` : "",
      { subject, body }
    );
    setSaved({ id: result.id, subject, body });
    return result.id;
  };

  const action = useMutation({
    mutationFn: async (kind: "save" | "test" | "send") => {
      const id = await save();
      if (kind === "test") await post(`/${id}/test`, { email: testEmail });
      if (kind === "send") await post(`/${id}/send`);
    },
    onSuccess: (_, kind) => {
      toast.success(
        { save: "Draft saved", test: `Test sent to ${testEmail}`, send: "Sending has started" }[kind]
      );
      if (kind === "send") onClose();
    },
    onError: (error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });
  const isRunning = (kind: typeof action.variables) =>
    action.isPending && action.variables === kind;

  const close = async () => {
    const canClose =
      !isDraft ||
      !isChanged ||
      (await prompt({
        title: "Close without saving?",
        description: "Your changes will be lost.",
        confirmText: "Close",
        cancelText: "Keep writing",
      }));
    if (canClose) onClose();
  };

  const send = async () => {
    const isConfirmed = await prompt({
      title: "Send to all subscribers?",
      description: "You can't stop it or take it back.",
      confirmText: "Send",
      cancelText: "Cancel",
      variant: "confirmation",
    });
    if (isConfirmed) action.mutate("send");
  };

  return (
    <Drawer open onOpenChange={(open) => !open && close()}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>
            {!newsletter ? "New newsletter" : isDraft ? "Edit newsletter" : newsletter.subject}
          </Drawer.Title>
          <Drawer.Description>
            {isDraft
              ? "Plain text. Leave an empty line to start a new paragraph. An unsubscribe link is added for you."
              : `${newsletter?.sent} sent, ${newsletter?.failed} failed, ${newsletter?.total} subscribers`}
          </Drawer.Description>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-4 overflow-y-auto">
          {isDraft ? (
            <>
              <div className="flex flex-col gap-2">
                <Label htmlFor="newsletter-subject">Subject</Label>
                <Input
                  id="newsletter-subject"
                  maxLength={200}
                  value={subject}
                  onChange={(event) => setSubject(event.target.value)}
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="newsletter-body">Text</Label>
                <Textarea
                  id="newsletter-body"
                  rows={14}
                  maxLength={20_000}
                  value={body}
                  onChange={(event) => setBody(event.target.value)}
                />
              </div>
              <form
                className="flex flex-col gap-2"
                onSubmit={(event) => {
                  event.preventDefault();
                  action.mutate("test");
                }}
              >
                <Label htmlFor="newsletter-test">Send a test first</Label>
                <div className="flex gap-2">
                  <div className="flex-1">
                    <Input
                      id="newsletter-test"
                      type="email"
                      required
                      placeholder="you@example.com"
                      value={testEmail}
                      onChange={(event) => setTestEmail(event.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    disabled={!emailEnabled || !isComplete || action.isPending}
                    isLoading={isRunning("test")}
                  >
                    Send test
                  </Button>
                </div>
              </form>
              {!emailEnabled && (
                <Text size="small" className="text-ui-fg-error">
                  Email isn&apos;t set up, so you can only save a draft.
                </Text>
              )}
            </>
          ) : (
            <Text className="whitespace-pre-line break-words">{newsletter?.body}</Text>
          )}
        </Drawer.Body>
        <Drawer.Footer>
          {isDraft ? (
            <>
              <Button
                variant="secondary"
                disabled={!isComplete || action.isPending}
                isLoading={isRunning("save")}
                onClick={() => action.mutate("save")}
              >
                Save draft
              </Button>
              <Button
                disabled={!emailEnabled || !isComplete || action.isPending}
                isLoading={isRunning("send")}
                onClick={send}
              >
                Send to all subscribers
              </Button>
            </>
          ) : (
            <Button variant="secondary" onClick={onClose}>
              Close
            </Button>
          )}
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  );
};

export const Newsletters = () => {
  const queryClient = useQueryClient();
  const prompt = usePrompt();
  const [page, setPage] = useState(0);
  /** "new" opens an empty editor */
  const [opened, setOpened] = useState<Newsletter | "new" | null>(null);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: [...QUERY_KEY, page],
    queryFn: () =>
      fetchAdmin<NewslettersResponse>(
        `/admin/newsletters?limit=${PAGE_SIZE}&offset=${page * PAGE_SIZE}`
      ),
    placeholderData: keepPreviousData,
    refetchInterval: ({ state }) =>
      state.data?.newsletters.some(({ status }) => status === "sending") ? 5_000 : false,
  });
  const count = data?.count ?? 0;
  const pageCount = Math.max(1, Math.ceil(count / PAGE_SIZE));
  if (data && page >= pageCount) setPage(pageCount - 1);

  const remove = useMutation({
    mutationFn: (id: string) => fetchAdmin(`/admin/newsletters/${id}`, { method: "DELETE" }),
    onSuccess: () => toast.success("Draft deleted"),
    onError: (error) => toast.error(error.message),
    onSettled: () => queryClient.invalidateQueries({ queryKey: QUERY_KEY }),
  });

  const confirmRemove = async ({ id, subject }: Newsletter) => {
    const isConfirmed = await prompt({
      title: "Delete this draft?",
      description: subject,
      confirmText: "Delete",
      cancelText: "Cancel",
    });
    if (isConfirmed) remove.mutate(id);
  };

  const renderRows = () => {
    if (!data?.newsletters.length) {
      return (
        <Table.Row>
          <td colSpan={5} className="h-24 text-center text-ui-fg-subtle">
            {isLoading ? (
              "Loading newsletters..."
            ) : isError ? (
              <div role="alert" className="flex items-center justify-center gap-2 text-ui-fg-error">
                Failed to load newsletters.
                <Button size="small" variant="secondary" onClick={() => refetch()}>
                  Retry
                </Button>
              </div>
            ) : (
              "No newsletters yet."
            )}
          </td>
        </Table.Row>
      );
    }
    return data.newsletters.map((newsletter) => {
      const { id, subject, status, total, sent, failed } = newsletter;
      return (
        <Table.Row key={id}>
          <Table.Cell className="max-w-xs truncate font-medium text-ui-fg-base">{subject}</Table.Cell>
          <Table.Cell>
            <StatusBadge color={STATUS_COLORS[status]}>
              <span className="capitalize">{status}</span>
            </StatusBadge>
          </Table.Cell>
          <Table.Cell>{status === "draft" ? "–" : `${sent} of ${total}`}</Table.Cell>
          <Table.Cell className={failed ? "text-ui-fg-error" : undefined}>
            {status === "draft" ? "–" : failed}
          </Table.Cell>
          <Table.Cell>
            <div className="flex justify-end gap-2">
              {status === "draft" && (
                <Button
                  size="small"
                  variant="transparent"
                  aria-label={`Delete ${subject}`}
                  onClick={() => confirmRemove(newsletter)}
                >
                  Delete
                </Button>
              )}
              <Button
                size="small"
                variant="secondary"
                aria-label={`${status === "draft" ? "Edit" : "Open"} ${subject}`}
                onClick={() => setOpened(newsletter)}
              >
                {status === "draft" ? "Edit" : "Open"}
              </Button>
            </div>
          </Table.Cell>
        </Table.Row>
      );
    });
  };

  return (
    <Container className="divide-y p-0">
      <div className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
        <div>
          <Heading level="h1">Newsletters</Heading>
          <Text size="small" className="text-ui-fg-subtle">
            Write to everyone on the subscriber list below. About 50 emails are sent each minute.
          </Text>
        </div>
        <Button size="small" disabled={!data} onClick={() => setOpened("new")}>
          New newsletter
        </Button>
      </div>

      <div className="overflow-x-auto">
        <Table>
          <Table.Header>
            <Table.Row>
              <Table.HeaderCell>Subject</Table.HeaderCell>
              <Table.HeaderCell>Status</Table.HeaderCell>
              <Table.HeaderCell>Sent</Table.HeaderCell>
              <Table.HeaderCell>Failed</Table.HeaderCell>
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

      {opened && data && (
        <Editor
          newsletter={opened === "new" ? undefined : opened}
          emailEnabled={data.email_enabled}
          onClose={() => setOpened(null)}
        />
      )}
    </Container>
  );
};

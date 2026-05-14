import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { api } from "@/services/api";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { useAuthStore } from "@/store/authStore";

const formSchema = z
  .object({
    email: z.string().email(),
    firstName: z.string().min(1),
    lastName: z.string().min(1),
    phone: z.string().optional(),
    password: z.string().optional(),
    sendLoginEmail: z.boolean(),
    patientId: z.string().optional(),
  })
  .superRefine((data, ctx) => {
    if (!data.sendLoginEmail && (!data.password || data.password.length < 8)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password must be at least 8 characters, or turn on email credentials.",
        path: ["password"],
      });
    }
  });

type FormValues = z.infer<typeof formSchema>;

const resetFormSchema = z
  .object({
    password: z.string().optional(),
    sendLoginEmail: z.boolean(),
  })
  .superRefine((data, ctx) => {
    if (!data.sendLoginEmail && (!data.password || data.password.length < 8)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Password min 8 characters, or enable email.",
        path: ["password"],
      });
    }
  });

type ResetFormValues = z.infer<typeof resetFormSchema>;

const assignableRoles = [
  "DOCTOR",
  "RECEPTIONIST",
  "NURSE",
  "LAB_TECH",
  "PHARMACIST",
  "ACCOUNTANT",
  "PATIENT",
  "SUPER_ADMIN",
] as const;

type UserStatus = "ACTIVE" | "INACTIVE" | "SUSPENDED";

type UserRow = {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phone?: string | null;
  status: UserStatus;
  roles: { role: { name: string } }[];
};

function statusBadgeClass(s: UserStatus) {
  if (s === "ACTIVE") return "bg-emerald-600/15 text-emerald-800 dark:text-emerald-300";
  if (s === "INACTIVE") return "bg-muted text-muted-foreground";
  return "bg-amber-600/15 text-amber-900 dark:text-amber-200";
}

export function StaffUsersPage() {
  const qc = useQueryClient();
  const myId = useAuthStore((s) => s.user?.id);
  const [rolePick, setRolePick] = useState<Record<string, boolean>>({});
  const [resetTarget, setResetTarget] = useState<UserRow | null>(null);

  const { data: users, isLoading: loadingUsers } = useQuery({
    queryKey: ["staff-users"],
    queryFn: async () => (await api.get("/users")).data as UserRow[],
  });

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      email: "",
      firstName: "",
      lastName: "",
      phone: "",
      password: "",
      sendLoginEmail: true,
      patientId: "",
    },
  });

  const resetForm = useForm<ResetFormValues>({
    resolver: zodResolver(resetFormSchema),
    defaultValues: { password: "", sendLoginEmail: true },
  });

  const sendLogin = form.watch("sendLoginEmail");
  const resetSendLogin = resetForm.watch("sendLoginEmail");

  const createUser = useMutation({
    mutationFn: async (values: FormValues & { roleNames: string[] }) => {
      const roleNames = values.roleNames;
      const body = {
        email: values.email,
        firstName: values.firstName,
        lastName: values.lastName,
        phone: values.phone || undefined,
        password: values.sendLoginEmail ? values.password || undefined : values.password,
        sendLoginEmail: values.sendLoginEmail,
        roleNames,
        patientId: values.patientId || undefined,
      };
      return (await api.post("/users", body)).data as { id: string; email: string; loginEmailSent: boolean };
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["staff-users"] });
      form.reset({
        email: "",
        firstName: "",
        lastName: "",
        phone: "",
        password: "",
        sendLoginEmail: true,
        patientId: "",
      });
      setRolePick({});
      if (data.loginEmailSent) {
        toast.success(`User created. Login instructions were sent to ${data.email}.`);
      } else {
        toast.success("User created. Share the password with them securely.");
      }
    },
    onError: (err: unknown) => {
      const ax = err as { response?: { data?: { error?: string } } };
      toast.error(ax.response?.data?.error ?? "Could not create user");
    },
  });

  const setStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string; status: UserStatus }) => {
      await api.patch(`/users/${id}/status`, { status });
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-users"] });
      toast.success("Status updated");
    },
    onError: (err: unknown) => {
      const ax = err as { response?: { data?: { error?: string } } };
      toast.error(ax.response?.data?.error ?? "Could not update status");
    },
  });

  const deleteUser = useMutation({
    mutationFn: async (id: string) => {
      await api.delete(`/users/${id}`);
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["staff-users"] });
      toast.success("User deleted");
    },
    onError: (err: unknown) => {
      const ax = err as { response?: { data?: { error?: string } } };
      toast.error(ax.response?.data?.error ?? "Could not delete user");
    },
  });

  const resetPassword = useMutation({
    mutationFn: async (payload: { id: string; password?: string; sendLoginEmail: boolean }) => {
      return (
        await api.post(`/users/${payload.id}/reset-password`, {
          password: payload.sendLoginEmail ? payload.password || undefined : payload.password,
          sendLoginEmail: payload.sendLoginEmail,
        })
      ).data as { ok: boolean; loginEmailSent: boolean };
    },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ["staff-users"] });
      setResetTarget(null);
      resetForm.reset({ password: "", sendLoginEmail: true });
      if (data.loginEmailSent) {
        toast.success("Password reset; new credentials were emailed.");
      } else {
        toast.success("Password reset; all sessions for that user were signed out.");
      }
    },
    onError: (err: unknown) => {
      const ax = err as { response?: { data?: { error?: string } } };
      toast.error(ax.response?.data?.error ?? "Could not reset password");
    },
  });

  const selectedRoles = useMemo(() => assignableRoles.filter((r) => rolePick[r]), [rolePick]);

  function onSubmit(values: FormValues) {
    const roleNames = selectedRoles;
    if (!roleNames.length) {
      toast.error("Select at least one role");
      return;
    }
    createUser.mutate({ ...values, roleNames });
  }

  function onResetSubmit(values: ResetFormValues) {
    if (!resetTarget) return;
    resetPassword.mutate({
      id: resetTarget.id,
      password: values.password || undefined,
      sendLoginEmail: values.sendLoginEmail,
    });
  }

  function confirmDelete(u: UserRow) {
    if (!window.confirm(`Delete user ${u.email}? This cannot be undone.`)) return;
    deleteUser.mutate(u.id);
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-2xl font-semibold">Staff &amp; users</h1>
        <p className="text-sm text-muted-foreground">
          Create accounts, change status, reset passwords, and remove users (configure Gmail in{" "}
          <code className="rounded bg-muted px-1">server/.env</code> for emailed credentials).
        </p>
      </div>

      <Dialog
        open={!!resetTarget}
        onOpenChange={(open) => {
          if (!open) {
            setResetTarget(null);
            resetForm.reset({ password: "", sendLoginEmail: true });
          }
        }}
      >
        <DialogContent className="max-w-md">
          <h2 className="text-lg font-semibold">Reset password</h2>
          <p className="text-sm text-muted-foreground">
            {resetTarget ? (
              <>
                For <span className="font-mono text-foreground">{resetTarget.email}</span>. Sessions will be revoked
                immediately.
              </>
            ) : null}
          </p>
          <form className="space-y-4 pt-2" onSubmit={resetForm.handleSubmit(onResetSubmit)}>
            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4"
                checked={resetSendLogin}
                onChange={(e) => resetForm.setValue("sendLoginEmail", e.target.checked, { shouldValidate: true })}
              />
              <span>
                <span className="font-medium">Email the new password</span>
                <span className="block text-muted-foreground">Uses the same Gmail settings as new-user invites.</span>
              </span>
            </label>
            {!resetSendLogin && (
              <div className="space-y-1">
                <Label htmlFor="resetPwd">New password (min 8)</Label>
                <Input id="resetPwd" type="password" autoComplete="new-password" {...resetForm.register("password")} />
                {resetForm.formState.errors.password && (
                  <p className="text-xs text-red-600">{resetForm.formState.errors.password.message}</p>
                )}
              </div>
            )}
            {resetSendLogin && (
              <div className="space-y-1">
                <Label htmlFor="resetPwdOpt">Optional fixed password</Label>
                <Input
                  id="resetPwdOpt"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Leave blank to auto-generate and email"
                  {...resetForm.register("password")}
                />
              </div>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setResetTarget(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={resetPassword.isPending}>
                {resetPassword.isPending ? "Saving…" : "Reset password"}
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>

      <Card>
        <CardHeader>
          <CardTitle>Directory</CardTitle>
          <CardDescription>Everyone who can sign in to the staff app or portal.</CardDescription>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {loadingUsers ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : (
            <table className="w-full min-w-[720px] text-left text-sm">
              <thead className="text-muted-foreground">
                <tr>
                  <th className="py-2 pr-2">Name</th>
                  <th className="py-2 pr-2">Email</th>
                  <th className="py-2 pr-2">Status</th>
                  <th className="py-2 pr-2">Roles</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody>
                {users?.map((u) => {
                  const isSelf = myId === u.id;
                  return (
                    <tr key={u.id} className="border-t">
                      <td className="py-2 pr-2">
                        {u.firstName} {u.lastName}
                        {isSelf ? (
                          <span className="ml-2 text-xs text-muted-foreground">(you)</span>
                        ) : null}
                      </td>
                      <td className="py-2 pr-2 font-mono text-xs">{u.email}</td>
                      <td className="py-2 pr-2">
                        <Badge className={cn("border-0", statusBadgeClass(u.status))}>{u.status}</Badge>
                      </td>
                      <td className="py-2 pr-2">
                        <div className="flex max-w-[220px] flex-wrap gap-1">
                          {u.roles.map((r) => (
                            <Badge key={r.role.name} className="border-dashed">
                              {r.role.name}
                            </Badge>
                          ))}
                        </div>
                      </td>
                      <td className="py-2 text-right">
                        <div className="flex flex-col items-end gap-2 sm:flex-row sm:justify-end">
                          <select
                            className="h-9 max-w-[140px] rounded-md border border-input bg-background px-2 text-xs"
                            value={u.status}
                            disabled={setStatus.isPending}
                            onChange={(e) => {
                              const status = e.target.value as UserStatus;
                              if (status === u.status) return;
                              setStatus.mutate({ id: u.id, status });
                            }}
                          >
                            <option value="ACTIVE">Active</option>
                            <option value="INACTIVE" disabled={isSelf}>
                              Inactive
                            </option>
                            <option value="SUSPENDED" disabled={isSelf}>
                              Suspended
                            </option>
                          </select>
                          <Button
                            type="button"
                            size="sm"
                            variant="secondary"
                            onClick={() => {
                              resetForm.reset({ password: "", sendLoginEmail: true });
                              setResetTarget(u);
                            }}
                          >
                            Reset password
                          </Button>
                          <Button
                            type="button"
                            size="sm"
                            variant="destructive"
                            disabled={deleteUser.isPending || isSelf}
                            title={isSelf ? "You cannot delete your own account" : undefined}
                            onClick={() => confirmDelete(u)}
                          >
                            Delete
                          </Button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Invite new user</CardTitle>
          <CardDescription>
            If “Email login instructions” is checked, the server generates a secure temporary password and sends it to the
            user’s email (same as login email).
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="mx-auto max-w-lg space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1">
                <Label htmlFor="firstName">First name</Label>
                <Input id="firstName" {...form.register("firstName")} />
                {form.formState.errors.firstName && (
                  <p className="text-xs text-red-600">{form.formState.errors.firstName.message}</p>
                )}
              </div>
              <div className="space-y-1">
                <Label htmlFor="lastName">Last name</Label>
                <Input id="lastName" {...form.register("lastName")} />
              </div>
            </div>
            <div className="space-y-1">
              <Label htmlFor="email">Work email (login)</Label>
              <Input id="email" type="email" autoComplete="off" {...form.register("email")} />
              {form.formState.errors.email && <p className="text-xs text-red-600">{form.formState.errors.email.message}</p>}
            </div>
            <div className="space-y-1">
              <Label htmlFor="phone">Phone (optional)</Label>
              <Input id="phone" {...form.register("phone")} />
            </div>

            <div className="space-y-2">
              <Label>Roles</Label>
              <div className="grid gap-2 sm:grid-cols-2">
                {assignableRoles.map((r) => (
                  <label key={r} className="flex cursor-pointer items-center gap-2 text-sm">
                    <input
                      type="checkbox"
                      checked={!!rolePick[r]}
                      onChange={(e) => setRolePick((p) => ({ ...p, [r]: e.target.checked }))}
                      className="h-4 w-4 rounded border-input"
                    />
                    {r.replaceAll("_", " ")}
                  </label>
                ))}
              </div>
            </div>

            <div className="space-y-1">
              <Label htmlFor="patientId">Patient ID (only for PATIENT portal login)</Label>
              <Input id="patientId" placeholder="cuid from Patients" {...form.register("patientId")} />
            </div>

            <label className="flex cursor-pointer items-start gap-2 text-sm">
              <input
                type="checkbox"
                className="mt-1 h-4 w-4"
                checked={sendLogin}
                onChange={(e) => form.setValue("sendLoginEmail", e.target.checked, { shouldValidate: true })}
              />
              <span>
                <span className="font-medium">Email login instructions to this address</span>
                <span className="block text-muted-foreground">
                  Requires MAIL_USER and GMAIL_APP_PASSWORD in server/.env. If off, set a password below.
                </span>
              </span>
            </label>

            {!sendLogin && (
              <div className="space-y-1">
                <Label htmlFor="password">Password (min 8 characters)</Label>
                <Input id="password" type="password" autoComplete="new-password" {...form.register("password")} />
                {form.formState.errors.password && (
                  <p className="text-xs text-red-600">{form.formState.errors.password.message}</p>
                )}
              </div>
            )}

            {sendLogin && (
              <div className="space-y-1">
                <Label htmlFor="passwordOptional">Optional: set a specific temporary password</Label>
                <Input
                  id="passwordOptional"
                  type="password"
                  autoComplete="new-password"
                  placeholder="Leave blank to auto-generate"
                  {...form.register("password")}
                />
                <p className="text-xs text-muted-foreground">If blank, a random 14-character password is generated and emailed.</p>
              </div>
            )}

            <Button type="submit" disabled={createUser.isPending}>
              {createUser.isPending ? "Creating…" : "Create user"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}

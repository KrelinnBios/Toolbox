"use client";

import { useRef, useState } from "react";
import { z } from "zod";
import { credential } from "../../../lib/validation/credentials";
import { CREDENTIAL_PATTERN, CREDENTIAL_RULE, type AuthUser } from "../../../src/shared/types";
import { post } from "../api";
import { afterLogin } from "../../../lib/auth/destination";

const schema = z.object({ account: credential, password: credential });

export function LoginForm({ next, onSuccess }: { next?: string; onSuccess?: () => void }) {
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const password = useRef<HTMLInputElement>(null);
  return <>
    <p className="prototype-modal-hint">输入未使用的用户名将自动注册。</p>
    <form className="prototype-login-form" method="post" autoComplete="on" onInput={() => setError("")} onSubmit={async event => {
      event.preventDefault();
      if (submitting) return;
      const fields = schema.safeParse(Object.fromEntries(new FormData(event.currentTarget)));
      if (!fields.success) { setError(`账号和密码${CREDENTIAL_RULE}。`); return; }
      setError("");
      setSubmitting(true);
      try {
        const { user } = await post<{ user: AuthUser }>("/api/auth/login", fields.data);
        const destination = afterLogin(user.role, next);
        const target = new URL(destination, location.origin);
        onSuccess?.();
        if (target.pathname === location.pathname && target.search === location.search) {
          history.replaceState(history.state, "", destination);
          location.reload();
        } else {
          location.assign(destination);
        }
      } catch (err) {
        setError(err instanceof Error ? err.message : "登录失败。");
        setSubmitting(false);
        password.current?.focus();
      }
    }}>
      {error && <p className="prototype-modal-error" role="alert">{error}</p>}
      <label className="prototype-field">用户名
        <input name="account" required autoComplete="username" autoCapitalize="none" spellCheck={false} data-modal-autofocus
          minLength={8} maxLength={16} pattern={CREDENTIAL_PATTERN} title={CREDENTIAL_RULE} placeholder="8–16 位小写字母或数字" />
      </label>
      <label className="prototype-field">密码
        <input ref={password} name="password" type="password" required autoComplete="current-password"
          minLength={8} maxLength={16} pattern={CREDENTIAL_PATTERN} title={CREDENTIAL_RULE} placeholder="8–16 位小写字母或数字" />
      </label>
      <button type="submit" className="prototype-button primary prototype-button--wide prototype-modal-submit" disabled={submitting}>登录 / 注册</button>
    </form>
  </>;
}

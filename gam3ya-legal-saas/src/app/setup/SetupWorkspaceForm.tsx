"use client";

import { useActionState } from "react";
import { createWorkspaceAction } from "./actions";

export function SetupWorkspaceForm() {
  const [state, action, pending] = useActionState(createWorkspaceAction, null);

  return (
    <form action={action} className="space-y-4 text-start">
      {state?.error && (
        <div
          role="alert"
          className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm leading-6 text-rose-700"
        >
          {state.error}
        </div>
      )}
      <div>
        <label htmlFor="firm_name" className="mb-1 block text-sm font-bold text-slate-700">
          اسم المكتب القانوني
        </label>
        <input
          id="firm_name"
          name="firm_name"
          required
          minLength={2}
          maxLength={200}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
      <div>
        <label htmlFor="full_name" className="mb-1 block text-sm font-bold text-slate-700">
          الاسم الكامل
        </label>
        <input
          id="full_name"
          name="full_name"
          required
          minLength={2}
          maxLength={200}
          className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-amber-500"
        />
      </div>
      <button
        type="submit"
        disabled={pending}
        className="w-full rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-extrabold text-slate-950 hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-60"
      >
        {pending ? "جارٍ إنشاء مساحة المكتب..." : "إنشاء مساحة المكتب والمتابعة"}
      </button>
    </form>
  );
}

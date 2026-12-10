import type { ComponentProps, ReactNode } from "react";

const control =
  "mt-1 block w-full rounded-[var(--radius-control)] border border-line bg-white px-3 py-2.5 text-base text-ink shadow-sm focus:border-brand-blue focus:outline-none focus:ring-2 focus:ring-blue-200 sm:text-sm";

type Base = { label: string; hint?: ReactNode; name: string; className?: string };

export function Field({ label, hint, className = "", ...props }: Base & ComponentProps<"input">) {
  return (
    <label className={`block text-sm font-medium text-ink ${className}`}>
      {label}
      {props.required ? <span className="text-danger"> *</span> : null}
      <input className={control} {...props} />
      {hint ? <span className="mt-1 block text-xs font-normal text-ink-muted">{hint}</span> : null}
    </label>
  );
}

export function TextArea({ label, hint, className = "", ...props }: Base & ComponentProps<"textarea">) {
  return (
    <label className={`block text-sm font-medium text-ink ${className}`}>
      {label}
      {props.required ? <span className="text-danger"> *</span> : null}
      <textarea rows={3} className={control} {...props} />
      {hint ? <span className="mt-1 block text-xs font-normal text-ink-muted">{hint}</span> : null}
    </label>
  );
}

export function Select({
  label, hint, options, placeholder, className = "", ...props
}: Base & ComponentProps<"select"> & { options: readonly { value: string; label: string }[]; placeholder?: string }) {
  return (
    <label className={`block text-sm font-medium text-ink ${className}`}>
      {label}
      {props.required ? <span className="text-danger"> *</span> : null}
      <select className={control} {...props}>
        {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
        {options.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
      {hint ? <span className="mt-1 block text-xs font-normal text-ink-muted">{hint}</span> : null}
    </label>
  );
}

/** Casillas para elegir varias personas (o cualquier lista). */
export function CheckboxGroup({
  label, name, options, defaultChecked = [], hint,
}: { label: string; name: string; options: readonly { value: string; label: string }[]; defaultChecked?: string[]; hint?: ReactNode }) {
  return (
    <fieldset className="text-sm">
      <legend className="font-medium text-ink">{label}</legend>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((o) => (
          <label
            key={o.value}
            className="flex cursor-pointer items-center gap-2 rounded-full border border-line bg-white px-3 py-2 has-[:checked]:border-brand-blue has-[:checked]:bg-blue-50"
          >
            <input type="checkbox" name={name} value={o.value} defaultChecked={defaultChecked.includes(o.value)} className="h-4 w-4 accent-[var(--color-brand-blue)]" />
            {o.label}
          </label>
        ))}
      </div>
      {hint ? <p className="mt-1 text-xs text-ink-muted">{hint}</p> : null}
    </fieldset>
  );
}

export function FormGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-2">{children}</div>;
}

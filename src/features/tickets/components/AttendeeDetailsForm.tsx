export interface AttendeeDetails { name: string; email: string; }
export interface AttendeeDetailsFormProps { value: AttendeeDetails; onChange: (v: AttendeeDetails) => void; errors?: Partial<AttendeeDetails>; }
export function AttendeeDetailsForm({ value, onChange, errors }: AttendeeDetailsFormProps) {
  return (
    <div>
      <label>Name <input value={value.name} onChange={(e) => onChange({ ...value, name: e.target.value })} /></label>
      {errors?.name && <p role="alert">{errors.name}</p>}
      <label>Email <input type="email" value={value.email} onChange={(e) => onChange({ ...value, email: e.target.value })} /></label>
      {errors?.email && <p role="alert">{errors.email}</p>}
    </div>
  );
}
export default AttendeeDetailsForm;

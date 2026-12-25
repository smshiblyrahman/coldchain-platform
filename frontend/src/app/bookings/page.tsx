import { BookingSimulator } from "../../components/BookingSimulator";
import { IdempotencyDemo } from "../../components/IdempotencyDemo";
export default function BookingsPage() { return <><section className="page-intro"><div><p className="eyebrow">RELIABILITY TESTS</p><h2>Booking safety</h2><p className="subtitle">Prove all or nothing allocation and safe retries under pressure.</p></div></section><div className="two-column"><BookingSimulator /><IdempotencyDemo /></div></>; }

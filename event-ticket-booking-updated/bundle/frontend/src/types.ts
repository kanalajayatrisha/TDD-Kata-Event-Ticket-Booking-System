export interface User { id: number; name: string; email: string; role: 'user' | 'admin' }
export interface EventItem {
  id: number; code: string; name: string; venue: string; category: string;
  date: string; price: number; seatsAvailable: number;
}
export interface Booking {
  id: number; eventId: number; tickets: number; unitPrice: number; totalPrice: number;
  bookedAt: string; status: 'confirmed' | 'cancelled'; cancellable: boolean; event: EventItem;
}
export interface EventFilters {
  name?: string; venue?: string; category?: string; from?: string; to?: string; minPrice?: string; maxPrice?: string;
  sort?: string; order?: string; includePast?: string;
}
export interface Stats {
  events: { total: number; upcoming: number };
  bookings: { confirmed: number; cancelled: number };
  ticketsSold: number; revenue: number;
  topEvents: { id: number; code: string; name: string; ticketsSold: number; revenue: number }[];
}

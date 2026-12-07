export const DASHBOARD_NAV = [
  { href: '/dashboard', label: 'Overview', icon: 'home', exact: true },
  { href: '/dashboard/courses', label: 'My courses', icon: 'book', exact: false },
  { href: '/dashboard/membership', label: 'Membership', icon: 'card', exact: false },
  { href: '/dashboard/profile', label: 'Profile & security', icon: 'user', exact: false },
  { href: '/dashboard/help', label: 'Help', icon: 'help', exact: false },
] as const;

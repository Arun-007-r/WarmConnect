const DONATIONS_KEY = 'warmconnect_local_donations';
const REQUESTS_KEY = 'warmconnect_local_requests';
const MATCHES_KEY = 'warmconnect_local_matches';

function readJson(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function countByStatus(items) {
  return items.reduce((acc, item) => {
    const key = item.status || 'Unknown';
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});
}

export function getDashboardStats(user) {
  const donations = readJson(DONATIONS_KEY);
  const requests = readJson(REQUESTS_KEY);
  const matches = readJson(MATCHES_KEY);

  const activeDonations = donations.filter((d) => d.status !== 'Cancelled');
  const activeRequests = requests.filter((r) => r.status !== 'Cancelled');

  const overall = {
    totalDonations: activeDonations.length,
    totalRequests: activeRequests.length,
    availableDonations: activeDonations.filter((d) => d.status === 'Available').length,
    matchedDonations: matches.length,
    pendingDeliveries: matches.filter((m) =>
      ['Pending Assignment', 'Assigned', 'Pickup Scheduled', 'Picked Up'].includes(
        m.deliveryStatus
      )
    ).length,
    completedDeliveries: matches.filter((m) => m.deliveryStatus === 'Delivered').length,
  };

  let roleStats = {};
  if (user?.role === 'donor') {
    const mine = donations.filter((d) => d.donorId === user.userId);
    const activeMine = mine.filter((d) => d.status !== 'Cancelled');
    roleStats = {
      myDonations: activeMine.length,
      availableQuantity: activeMine.reduce(
        (sum, d) => sum + Number(d.availableQuantity || 0),
        0
      ),
      allocatedQuantity: activeMine.reduce(
        (sum, d) => sum + Number(d.allocatedQuantity || 0),
        0
      ),
      statusBreakdown: countByStatus(mine),
    };
  } else if (user?.role === 'ngo') {
    const mine = requests.filter((r) => r.requesterId === user.userId);
    const activeMine = mine.filter((r) => r.status !== 'Cancelled');
    roleStats = {
      myRequests: activeMine.length,
      fulfilledQuantity: activeMine.reduce(
        (sum, r) => sum + Number(r.fulfilledQuantity || 0),
        0
      ),
      remainingQuantity: activeMine.reduce(
        (sum, r) => sum + Number(r.remainingQuantity || 0),
        0
      ),
      statusBreakdown: countByStatus(mine),
    };
  } else if (user?.role === 'volunteer') {
    const mine = matches.filter((m) => m.volunteerId === user.userId);
    roleStats = {
      assignedDeliveries: mine.filter((m) =>
        ['Assigned', 'Pickup Scheduled', 'Picked Up'].includes(m.deliveryStatus)
      ).length,
      pendingPickups: mine.filter((m) =>
        ['Assigned', 'Pickup Scheduled'].includes(m.deliveryStatus)
      ).length,
      completedDeliveries: mine.filter((m) => m.deliveryStatus === 'Delivered').length,
    };
  }

  return { overall, roleStats };
}

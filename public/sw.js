// Push service worker for DOS Club One (DC-076). It only shows a notification and opens a page of this site when it is tapped.
self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (e) { d = {}; }
  event.waitUntil(self.registration.showNotification(d.title || "DOS Club One", { body: d.body || "", tag: d.tag || "nudges", data: { url: typeof d.url === "string" && d.url.startsWith("/") ? d.url : "/home" } }));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = (event.notification.data && event.notification.data.url) || "/home";
  event.waitUntil(clients.openWindow(url));
});

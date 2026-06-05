export const metadata = { title: "Content Analytics", description: "Track performance, predict what to post next." };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <head>
        <script src="https://cdn.jsdelivr.net/npm/chart.js@4" />
      </head>
      <body style={{ margin: 0, fontFamily: "-apple-system, Segoe UI, Roboto, sans-serif", background: "#0e1116", color: "#e6edf3" }}>
        {children}
      </body>
    </html>
  );
}

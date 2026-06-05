export const metadata = {
  title: "Scholarship Matcher",
  description: "Match a student profile to scholarships by fit.",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          fontFamily: "-apple-system, Segoe UI, Roboto, sans-serif",
          background: "#0e1116",
          color: "#e6edf3",
        }}
      >
        {children}
      </body>
    </html>
  );
}

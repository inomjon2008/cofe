import App from "./Admin.jsx";
import Store from "./Store.jsx";
import {createRoot} from "react-dom/client";
export default function UncleSteve() {
  return location.pathname.startsWith("/admin") ? <App /> : <Store />;
}
if (typeof document !== "undefined")
  createRoot(document.getElementById("root")).render(<UncleSteve />);

import { Routes, Route } from "react-router-dom";
import Books from "@/pages/Books";
import Home from "@/pages/Home";

// One <Route> per page in src/pages; BrowserRouter already wraps this in main.tsx.
export default function App() {
  return (
    <Routes>
      <Route path="/accounts" element={<Books />} />
      <Route path="/" element={<Home />} />
    </Routes>
  );
}

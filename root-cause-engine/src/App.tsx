import { MotionConfig } from "framer-motion";
import { RouterProvider } from "react-router-dom";
import { BootSequence } from "./components/motion/BootSequence";
import { AuthProvider } from "./context/AuthContext";
import { RoleProvider } from "./context/RoleContext";
import { router } from "./routes/router";

export function App() {
  return (
    // reducedMotion="user" makes every Framer Motion animation in the app
    // automatically honor prefers-reduced-motion — no per-component check needed.
    <MotionConfig reducedMotion="user">
      <AuthProvider>
        <RoleProvider>
          {/* Sits above the router so the real app mounts and loads
              underneath it immediately — the boot sequence is a cosmetic
              curtain, never a loading gate. */}
          <BootSequence />
          <RouterProvider router={router} />
        </RoleProvider>
      </AuthProvider>
    </MotionConfig>
  );
}

/**
 * Boot hook. Node-only work lives in instrumentation.node.ts so the
 * Edge bundle never traces the MongoDB driver (Next.js runtime split).
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { registerNode } = await import("./instrumentation.node");
    await registerNode();
  }
}

import { describe, it, expect, vi, beforeEach } from "vitest";
import { mount, flushPromises } from "@vue/test-utils";
import { invoke } from "@tauri-apps/api/core";
import App from "./App.vue";

// The Tauri IPC bridge does not exist under happy-dom: stub the `greet` command.
vi.mock("@tauri-apps/api/core", () => ({
  invoke: vi.fn(),
}));

describe("App", () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset();
  });

  it("mounts the welcome heading", () => {
    const wrapper = mount(App);
    expect(wrapper.get("h1").text()).toBe("Welcome to Tauri + Vue");
  });

  it("sends the typed name to the greet command and shows its reply", async () => {
    vi.mocked(invoke).mockResolvedValue("Hello, Ada! You've been greeted from Rust!");
    const wrapper = mount(App);

    await wrapper.get("#greet-input").setValue("Ada");
    await wrapper.get("form").trigger("submit");
    await flushPromises();

    expect(invoke).toHaveBeenCalledWith("greet", { name: "Ada" });
    expect(wrapper.text()).toContain("Hello, Ada! You've been greeted from Rust!");
  });
});

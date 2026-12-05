/**
 * Tests of the starting screen: its heading, and the round trip of its form through the
 * application's `greet` command, whose IPC call is mocked. Exports nothing.
 */
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { invoke } from '@tauri-apps/api/core'
import StarterPage from './StarterPage.vue'

// The Tauri IPC bridge does not exist under happy-dom: stub the commands.
vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn()
}))

describe('StarterPage', () => {
  beforeEach(() => {
    vi.mocked(invoke).mockReset()
  })

  it('mounts the welcome heading', () => {
    const wrapper = mount(StarterPage)
    expect(wrapper.get('h1').text()).toBe('Welcome to Tauri + Vue')
  })

  it("sends the typed name to the application's greet command and shows its reply", async () => {
    vi.mocked(invoke).mockResolvedValue("Hello, Ada! You've been greeted from Rust!")
    const wrapper = mount(StarterPage)

    await wrapper.get('#greet-input').setValue('Ada')
    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(invoke).toHaveBeenCalledWith('plugin:application|greet', { name: 'Ada' })
    expect(wrapper.text()).toContain("Hello, Ada! You've been greeted from Rust!")
  })

  it('shows the error when the command is refused', async () => {
    vi.mocked(invoke).mockRejectedValue('application.greet not allowed')
    const wrapper = mount(StarterPage)

    await wrapper.get('form').trigger('submit')
    await flushPromises()

    expect(wrapper.text()).toContain('The greeting failed: application.greet not allowed')
  })
})

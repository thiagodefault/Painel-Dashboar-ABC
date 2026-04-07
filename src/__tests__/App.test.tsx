import { render, screen } from '@testing-library/react'
import { describe, it, expect, vi } from 'vitest'
import App from '../../App'
import { storageService } from '../../services/storageService'

describe('App', () => {
  it('renders without crashing and shows root after loading', async () => {
    // Mock storageService to resolve immediately so App finishes loading
    vi.spyOn(storageService, 'getConfig').mockResolvedValue({ vendedoresMap: {} })
    vi.spyOn(storageService, 'getData').mockResolvedValue(null)
    vi.spyOn(storageService, 'getHistory').mockResolvedValue({ meses: [] })
    vi.spyOn(storageService, 'getContasPagar').mockResolvedValue([])
    vi.spyOn(storageService, 'getRecebimentos').mockResolvedValue([])
    vi.spyOn(storageService, 'saveConfig').mockResolvedValue(undefined)

    render(<App />)

    const root = await screen.findByTestId('app-root')
    expect(root).toBeInTheDocument()
  })
})

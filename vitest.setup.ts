import '@testing-library/jest-dom'
import { vi } from 'vitest'

// make vi available globally in tests (TypeScript may still need types)
(global as any).vi = vi

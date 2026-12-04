import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError } from '../../contracts/types'
import t from '../../texts/pl'
import { Onboarding } from './Onboarding'

describe('Onboarding (R20, R5)', () => {
  it('NICK_TAKEN → tekst z pl.ts', async () => {
    const onRegister = vi.fn().mockRejectedValue(new ApiError('NICK_TAKEN', 409))
    render(<Onboarding onRegister={onRegister} />)
    await userEvent.type(screen.getByLabelText(t.onboarding.nickLabel), 'Ala')
    await userEvent.click(screen.getByRole('button', { name: t.onboarding.submit }))
    expect(onRegister).toHaveBeenCalledWith('Ala')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.NICK_TAKEN)
  })

  it('INVALID → tekst z pl.ts', async () => {
    const onRegister = vi.fn().mockRejectedValue(new ApiError('INVALID', 400))
    render(<Onboarding onRegister={onRegister} />)
    await userEvent.type(screen.getByLabelText(t.onboarding.nickLabel), 'Ala')
    await userEvent.click(screen.getByRole('button', { name: t.onboarding.submit }))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.INVALID)
  })

  it('nick 2 znaki → błąd bez wywołania API', async () => {
    const onRegister = vi.fn()
    render(<Onboarding onRegister={onRegister} />)
    await userEvent.type(screen.getByLabelText(t.onboarding.nickLabel), 'Al')
    await userEvent.click(screen.getByRole('button', { name: t.onboarding.submit }))
    expect(screen.getByRole('alert')).toHaveTextContent(t.onboarding.nickTooShort)
    expect(onRegister).not.toHaveBeenCalled()
  })

  it('nick 17 znaków → błąd bez wywołania API', async () => {
    const onRegister = vi.fn()
    render(<Onboarding onRegister={onRegister} />)
    await userEvent.type(screen.getByLabelText(t.onboarding.nickLabel), 'a'.repeat(17))
    await userEvent.click(screen.getByRole('button', { name: t.onboarding.submit }))
    expect(screen.getByRole('alert')).toHaveTextContent(t.onboarding.nickTooLong)
    expect(onRegister).not.toHaveBeenCalled()
  })

  it('pokazuje informację „nie wygaszaj ekranu” (R5)', () => {
    render(<Onboarding onRegister={vi.fn()} />)
    expect(screen.getByRole('heading', { name: 'Nie wygaszaj ekranu' })).toBeInTheDocument()
  })
})

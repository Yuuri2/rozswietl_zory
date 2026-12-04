import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { ApiError, type Guild } from '../../contracts/types'
import t from '../../texts/pl'
import { actionsStub } from '../stubs'
import { GuildView } from './GuildView'

const guild: Guild = {
  id: 'g1',
  name: 'Żarki',
  color: '#e4572e',
  code: 'AB12CD',
  members: [
    { nick: 'Ala', hexCount: 3 },
    { nick: 'Ola', hexCount: 4 },
  ],
  hexCount: 7,
}

describe('GuildView (R15)', () => {
  it('bez gildii → formularze załóż i dołącz', async () => {
    render(<GuildView actions={actionsStub} onChanged={vi.fn()} />)
    expect(await screen.findByText(t.guild.none)).toBeInTheDocument()
    expect(screen.getByLabelText(t.guild.nameLabel)).toBeInTheDocument()
    expect(screen.getByLabelText(t.guild.codeLabel)).toBeInTheDocument()
  })

  it('założenie → widok gildii z kodem i odświeżenie me', async () => {
    const createGuild = vi.fn().mockResolvedValue(guild)
    const onChanged = vi.fn().mockResolvedValue(undefined)
    render(<GuildView actions={{ ...actionsStub, createGuild }} onChanged={onChanged} />)
    await userEvent.type(await screen.findByLabelText(t.guild.nameLabel), 'Żarki')
    await userEvent.click(screen.getByRole('button', { name: t.guild.create }))
    expect(createGuild).toHaveBeenCalledWith('Żarki')
    expect(await screen.findByTestId('guild-code')).toHaveTextContent('AB12CD')
    expect(onChanged).toHaveBeenCalled()
  })

  it('nazwa zajęta → NAME_TAKEN z pl.ts', async () => {
    const createGuild = vi.fn().mockRejectedValue(new ApiError('NAME_TAKEN', 409))
    render(<GuildView actions={{ ...actionsStub, createGuild }} onChanged={vi.fn()} />)
    await userEvent.type(await screen.findByLabelText(t.guild.nameLabel), 'Żarki')
    await userEvent.click(screen.getByRole('button', { name: t.guild.create }))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.NAME_TAKEN)
  })

  it('nazwa 2 znaki → błąd bez wywołania API', async () => {
    const createGuild = vi.fn()
    render(<GuildView actions={{ ...actionsStub, createGuild }} onChanged={vi.fn()} />)
    await userEvent.type(await screen.findByLabelText(t.guild.nameLabel), 'Ża')
    await userEvent.click(screen.getByRole('button', { name: t.guild.create }))
    expect(screen.getByRole('alert')).toHaveTextContent(t.guild.nameTooShort)
    expect(createGuild).not.toHaveBeenCalled()
  })

  it('dołączenie: kod wielkimi literami; GUILD_FULL → tekst', async () => {
    const joinGuild = vi.fn().mockRejectedValue(new ApiError('GUILD_FULL', 409))
    render(<GuildView actions={{ ...actionsStub, joinGuild }} onChanged={vi.fn()} />)
    await userEvent.type(await screen.findByLabelText(t.guild.codeLabel), 'ab12cd')
    await userEvent.click(screen.getByRole('button', { name: t.guild.join }))
    expect(joinGuild).toHaveBeenCalledWith('AB12CD')
    expect(await screen.findByRole('alert')).toHaveTextContent(t.errors.GUILD_FULL)
  })

  it('zły kod → 404 → „Nie ma gildii z tym kodem”', async () => {
    const joinGuild = vi.fn().mockRejectedValue(new ApiError('NOT_FOUND', 404))
    render(<GuildView actions={{ ...actionsStub, joinGuild }} onChanged={vi.fn()} />)
    await userEvent.type(await screen.findByLabelText(t.guild.codeLabel), 'ZZZZZZ')
    await userEvent.click(screen.getByRole('button', { name: t.guild.join }))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.guild.notFound)
  })

  it('w gildii → członkowie, liczba heksów; wyjście po potwierdzeniu', async () => {
    const leaveGuild = vi.fn().mockResolvedValue(undefined)
    render(<GuildView actions={{ ...actionsStub, myGuild: vi.fn().mockResolvedValue(guild), leaveGuild }} onChanged={vi.fn()} />)
    expect(await screen.findByText(t.guild.members(2, 30))).toBeInTheDocument()
    expect(screen.getByText(t.guild.hexCount(7))).toBeInTheDocument()
    expect(screen.getByText('Ola')).toBeInTheDocument()
    await userEvent.click(screen.getByRole('button', { name: t.guild.leave }))
    expect(leaveGuild).not.toHaveBeenCalled()
    await userEvent.click(screen.getByRole('button', { name: t.common.confirm }))
    expect(leaveGuild).toHaveBeenCalled()
    expect(await screen.findByText(t.guild.none)).toBeInTheDocument()
  })

  it('brak wolnych kolorów (LIMIT_REACHED) → tekst o kolorach, nie o heksach', async () => {
    const createGuild = vi.fn().mockRejectedValue(new ApiError('LIMIT_REACHED', 409))
    render(<GuildView actions={{ ...actionsStub, createGuild }} onChanged={vi.fn()} />)
    await userEvent.type(await screen.findByLabelText(t.guild.nameLabel), 'Trzynasta')
    await userEvent.click(screen.getByRole('button', { name: t.guild.create }))
    expect(await screen.findByRole('alert')).toHaveTextContent(t.guild.noColors)
  })
})

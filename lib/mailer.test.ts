import { describe, it, expect, vi, beforeEach } from 'vitest'

const mockSendMail = vi.hoisted(() => vi.fn().mockResolvedValue({ messageId: 'test-id' }))

vi.mock('nodemailer', () => ({
  default: {
    createTransport: vi.fn(() => ({ sendMail: mockSendMail })),
  },
}))

vi.mock('@/lib/logger', () => ({ logger: { info: vi.fn(), error: vi.fn(), warn: vi.fn() } }))

beforeEach(() => {
  process.env.GMAIL_USER = 'test@gmail.com'
  process.env.GMAIL_APP_PASSWORD = 'test-pass-1234'
})

describe('send', () => {
  it('resolves without error when transporter succeeds', async () => {
    const { send } = await import('@/lib/mailer')

    await expect(
      send({ to: 'recipient@example.pl', subject: 'Test', text: 'Treść emaila' })
    ).resolves.toBeUndefined()

    expect(mockSendMail).toHaveBeenCalledWith(
      expect.objectContaining({ to: 'recipient@example.pl', subject: 'Test' })
    )
  })

  it('throws AppError when SMTP fails', async () => {
    mockSendMail.mockRejectedValueOnce(new Error('Connection refused'))
    const { send } = await import('@/lib/mailer')

    await expect(
      send({ to: 'bad@example.pl', subject: 'Test', text: 'Body' })
    ).rejects.toMatchObject({ code: 'SMTP_ERROR' })
  })
})

import { test, expect, type Page } from '@playwright/test'

/** 深链接进入点餐视图，应用会自动绑定示例桌台 A08。 */
async function enterMenu(page: Page) {
  await page.goto('/#/menu')
  await expect(page.getByRole('heading', { name: '鎏金番茄鸳鸯锅' })).toBeVisible()
}

/** 打开桌边服务弹层；中英文场景共用。 */
async function openServiceSheet(page: Page) {
  await page.getByRole('button', { name: /呼叫服务|Call Service/ }).click()
  await expect(page.getByRole('dialog')).toBeVisible()
}

/** 在已打开的桌边服务弹层内呼叫指定服务；按钮可访问名以服务名开头。 */
async function callService(page: Page, name: string) {
  await page.getByRole('dialog').getByRole('button', { name: new RegExp(`^${name}`) }).click()
}

/** Escape 关闭 Radix Dialog，并等待遮罩退出以避免拦截后续点击。 */
async function closeDialog(page: Page) {
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog')).toBeHidden()
}

/** 通过演示控制台批量模拟服务员响应。 */
async function respondAll(page: Page) {
  await page.getByRole('button', { name: '演示控制台' }).click()
  await page.getByRole('button', { name: '模拟服务员响应' }).click()
  await page.getByRole('button', { name: '完成设置' }).click()
  await expect(page.getByRole('dialog')).toBeHidden()
}

/** 顶栏红点为无文本 span，按 aria-label 作用域做 CSS 兜底定位。 */
const headerServiceDot = (page: Page) => page.locator('header button[aria-label="呼叫服务"] span.bg-chili-500')
/** 底部导航角标仅在数量 > 0 时渲染。 */
const mobileNavBadge = (page: Page) => page.locator('nav').getByRole('button', { name: /^服务/ }).locator('span.bg-chili-500')

test.describe('桌边服务取消呼叫 - E2E 验收测试', () => {
  test('E2E-CANCEL-001: 取消单条等待呼叫后记录保留并显示已取消与取消时间', async ({ page }) => {
    await enterMenu(page)
    await openServiceSheet(page)
    await callService(page, '加汤')

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('等待响应', { exact: true })).toBeVisible()
    await expect(dialog.getByRole('button', { name: '取消加汤呼叫' })).toBeVisible()

    await dialog.getByRole('button', { name: '取消加汤呼叫' }).click()

    await expect(dialog.getByText('已取消', { exact: true })).toBeVisible()
    await expect(dialog.getByText(/取消于 \d{2}:\d{2}/)).toBeVisible()
    await expect(dialog.getByRole('button', { name: '取消加汤呼叫' })).toHaveCount(0)
    await expect(dialog.getByText('等待响应', { exact: true })).toHaveCount(0)
    await expect(page.getByRole('status')).toContainText('已取消呼叫：加汤')
  })

  test('E2E-CANCEL-002: 取消一条不影响其他等待记录，待响应计数减一', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await enterMenu(page)
    await openServiceSheet(page)
    await callService(page, '加汤')
    await callService(page, '加饮料')
    await closeDialog(page)

    await expect(mobileNavBadge(page)).toHaveText('2')

    await openServiceSheet(page)
    await page.getByRole('dialog').getByRole('button', { name: '取消加汤呼叫' }).click()
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByRole('button', { name: '取消加饮料呼叫' })).toBeVisible()
    await expect(dialog.getByText('已响应', { exact: true })).toHaveCount(0)
    await closeDialog(page)

    await expect(mobileNavBadge(page)).toHaveText('1')
  })

  test('E2E-CANCEL-003: 最后一条等待呼叫取消后顶栏红点与底部角标消失', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await enterMenu(page)
    await openServiceSheet(page)
    await callService(page, '加汤')
    await closeDialog(page)

    await expect(headerServiceDot(page)).toHaveCount(1)
    await expect(mobileNavBadge(page)).toHaveText('1')

    await openServiceSheet(page)
    await page.getByRole('dialog').getByRole('button', { name: '取消加汤呼叫' }).click()
    await closeDialog(page)

    await expect(headerServiceDot(page)).toHaveCount(0)
    await expect(mobileNavBadge(page)).toHaveCount(0)
  })

  test('E2E-CANCEL-004: 已响应记录不提供取消入口', async ({ page }) => {
    await enterMenu(page)
    await openServiceSheet(page)
    await callService(page, '加汤')
    await closeDialog(page)
    await respondAll(page)

    await openServiceSheet(page)
    await expect(page.getByRole('dialog').getByText('已响应', { exact: true })).toBeVisible()
    await expect(page.getByRole('dialog').getByRole('button', { name: '取消加汤呼叫' })).toHaveCount(0)
    await expect(headerServiceDot(page)).toHaveCount(0)
  })

  test('E2E-CANCEL-005: 批量响应只作用于剩余等待记录', async ({ page }) => {
    await enterMenu(page)
    await openServiceSheet(page)
    await callService(page, '加汤')
    await callService(page, '加饮料')
    await page.getByRole('dialog').getByRole('button', { name: '取消加汤呼叫' }).click()
    await closeDialog(page)
    await respondAll(page)

    await openServiceSheet(page)
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('已取消', { exact: true })).toHaveCount(1)
    await expect(dialog.getByText('已响应', { exact: true })).toHaveCount(1)
    await expect(dialog.getByRole('button', { name: /^取消.*呼叫$/ })).toHaveCount(0)
    await expect(headerServiceDot(page)).toHaveCount(0)
  })

  test('E2E-CANCEL-006: 重复取消保持幂等，不重复递减', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await enterMenu(page)
    await openServiceSheet(page)
    await callService(page, '加汤')
    await page.getByRole('dialog').getByRole('button', { name: '取消加汤呼叫' }).click()

    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('已取消', { exact: true })).toHaveCount(1)
    await expect(dialog.getByRole('button', { name: '取消加汤呼叫' })).toHaveCount(0)
    await closeDialog(page)
    await expect(headerServiceDot(page)).toHaveCount(0)
    await expect(mobileNavBadge(page)).toHaveCount(0)
  })

  test('E2E-CANCEL-007: 英文文案完整，无原始 key 泄露', async ({ page }) => {
    await enterMenu(page)
    await page.getByRole('button', { name: '切换语言' }).click()
    await expect(page.getByRole('button', { name: 'Call Service' })).toBeVisible()

    await openServiceSheet(page)
    await callService(page, 'Add Broth')
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: 'Cancel Add Broth call' }).click()

    await expect(dialog.getByText('Cancelled', { exact: true })).toBeVisible()
    await expect(dialog.getByText(/Cancelled at \d{2}:\d{2}(?:\s?[AP]M)?/)).toBeVisible()
    await expect(page.getByRole('status')).toContainText('Cancelled call: Add Broth')
    await expect(page.getByText(/service\.[a-z_]+/)).toHaveCount(0)
  })

  test('E2E-CANCEL-008: 老人模式下取消入口可见可用且触控区域足够', async ({ page }) => {
    await enterMenu(page)
    await page.getByRole('button', { name: '切换至老人模式' }).click()
    await expect(page.locator('html')).toHaveClass(/elderly/)

    await openServiceSheet(page)
    await callService(page, '加汤')
    const cancelButton = page.getByRole('dialog').getByRole('button', { name: '取消加汤呼叫' })
    await expect(cancelButton).toBeVisible()
    await expect(cancelButton).toBeEnabled()

    await expect.poll(async () => (await cancelButton.boundingBox())?.height ?? 0).toBeGreaterThanOrEqual(35.2)
    await cancelButton.click()
    await expect(page.getByRole('dialog').getByText('已取消', { exact: true })).toBeVisible()
    await expect(page.getByRole('status')).toContainText('已取消呼叫：加汤')
  })

  test('E2E-CANCEL-009: 控制台待响应数量与顾客侧口径一致，响应后仅剩余等待记录被推进', async ({ page }) => {
    await enterMenu(page)
    await openServiceSheet(page)
    await callService(page, '加汤')
    await callService(page, '加饮料')
    await page.getByRole('dialog').getByRole('button', { name: '取消加汤呼叫' }).click()
    await closeDialog(page)

    await page.getByRole('button', { name: '演示控制台' }).click()
    const consoleDialog = page.getByRole('dialog')
    await expect(consoleDialog.getByText('1 个待响应', { exact: true })).toBeVisible()
    await consoleDialog.getByRole('button', { name: '模拟服务员响应' }).click()
    await expect(consoleDialog.getByText('0 个待响应', { exact: true })).toBeVisible()
    await consoleDialog.getByRole('button', { name: '完成设置' }).click()
    await expect(consoleDialog).toBeHidden()

    await openServiceSheet(page)
    const dialog = page.getByRole('dialog')
    await expect(dialog.getByText('已取消', { exact: true })).toHaveCount(1)
    await expect(dialog.getByText('已响应', { exact: true })).toHaveCount(1)
    await expect(dialog.getByRole('button', { name: /^取消.*呼叫$/ })).toHaveCount(0)
    await expect(headerServiceDot(page)).toHaveCount(0)
  })

  test('E2E-CANCEL-010: 买单呼叫与一键加汤路径均可取消，其他等待记录保留', async ({ page }) => {
    await enterMenu(page)
    await openServiceSheet(page)
    const dialog = page.getByRole('dialog')
    await dialog.getByRole('button', { name: '一键呼叫加汤' }).click()
    await callService(page, '买单')
    await dialog.getByRole('button', { name: '取消买单呼叫' }).click()

    await expect(dialog.getByText('已取消', { exact: true })).toHaveCount(1)
    await expect(dialog.getByText(/取消于 \d{2}:\d{2}/)).toBeVisible()
    await expect(page.getByRole('status')).toContainText('已取消呼叫：买单')
    await expect(dialog.getByRole('button', { name: '取消加汤呼叫' })).toBeVisible()
    await expect(dialog.getByText('等待响应', { exact: true })).toHaveCount(1)

    await closeDialog(page)
    await expect(headerServiceDot(page)).toHaveCount(1)
    await page.getByRole('button', { name: '演示控制台' }).click()
    await expect(page.getByRole('dialog').getByText('1 个待响应', { exact: true })).toBeVisible()
  })
})

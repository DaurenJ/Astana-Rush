import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':1200,'height':630})
        await pg.goto('file:///home/claude/astana-rush/tools/icon/og.html'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='/home/claude/astana-rush/og.jpg', type='jpeg', quality=88)
        await b.close()
asyncio.run(main())

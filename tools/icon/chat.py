import asyncio
from playwright.async_api import async_playwright
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome')
        pg = await b.new_page(viewport={'width':420,'height':420})
        await pg.goto('file:///home/claude/astana-rush/tools/icon/chat.html'); await pg.wait_for_timeout(400)
        await pg.locator('body > div').screenshot(path='/tmp/chat.png'); await b.close()
asyncio.run(main())

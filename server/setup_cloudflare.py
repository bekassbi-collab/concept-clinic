#!/usr/bin/env python3
"""Deploy the clinic API; enable the public form only after Telegram delivery."""
import base64
import getpass
import json
import os
from pathlib import Path
import re
import secrets
import subprocess
import sys
import urllib.request
import urllib.error
import uuid

ROOT = Path.home() / 'Applications/concept-tools/cloudflare-runtime'
ROOT.mkdir(parents=True, exist_ok=True)
NODE = Path('/Applications/ChatGPT.app/Contents/Resources/cua_node/bin')
ENV = dict(os.environ, PATH=str(NODE) + ':' + os.environ.get('PATH', ''), COREPACK_ENABLE_DOWNLOAD_PROMPT='0')
GH = str(Path.home() / 'Applications/concept-tools/github-cli/gh')
REPO = 'bekassbi-collab/concept-clinic'
ORIGIN = 'https://bekassbi-collab.github.io'
ACCOUNT = '29f505655c124926d0d9cf9c0c15a95d'

def run(args, data=None, capture=False):
    p = subprocess.run(args, input=data, text=True, env=ENV, cwd=ROOT,
                       stdout=subprocess.PIPE if capture else None,
                       stderr=subprocess.PIPE if capture else None)
    if p.returncode:
        if capture:
            print(p.stdout or '', p.stderr or '')
        raise RuntimeError('Команда не завершилась успешно: ' + args[0])
    return p.stdout or ''

def request(url, payload=None, origin=False):
    headers = {'Content-Type': 'application/json'}
    if origin:
        headers['Origin'] = ORIGIN
    req = urllib.request.Request(url, data=json.dumps(payload).encode() if payload is not None else None, headers=headers)
    with urllib.request.urlopen(req, timeout=40) as response:
        return json.load(response)

def main():
    print('Подготовка Cloudflare. Пароль от GitHub и Cloudflare вводить здесь не нужно.')
    wrangler = ROOT / 'node_modules/.bin/wrangler'
    # Explicitly permit only Wrangler's two executable build dependencies.
    # Rebuild also repairs a previous install stopped by pnpm's build policy.
    (ROOT / 'pnpm-workspace.yaml').write_text('allowBuilds:\n  esbuild: true\n  workerd: true\n')
    if not wrangler.exists():
        (ROOT / 'package.json').write_text('{"private":true}')
        run([str(NODE / 'corepack'), 'pnpm', 'add', 'wrangler@latest'])
    run([str(NODE / 'corepack'), 'pnpm', 'rebuild', 'esbuild', 'workerd'])
    def cf(*args, **kwargs):
        return run([str(wrangler), *args], **kwargs)
    identity = cf('whoami', capture=True)
    if ACCOUNT not in identity:
        print('Подтвердите вход Cloudflare в открывшемся браузере.')
        cf('login')
        if ACCOUNT not in cf('whoami', capture=True):
            raise RuntimeError('Войдите в Cloudflare аккаунт клиники и повторите запуск.')
    for filename in ['worker.mjs', 'schema.sql']:
        raw = run([GH, 'api', 'repos/' + REPO + '/contents/server/' + filename], capture=True)
        (ROOT / filename).write_bytes(base64.b64decode(json.loads(raw)['content']))
    config = {'name': 'concept-clinic-api', 'main': 'worker.mjs', 'account_id': ACCOUNT,
              'compatibility_date': '2026-01-01', 'workers_dev': True,
              'vars': {'ALLOWED_ORIGIN': ORIGIN}}
    cfg = ROOT / 'wrangler.json'
    cfg.write_text(json.dumps(config))
    databases = json.loads(cf('d1', 'list', '--json', capture=True))
    database = next((d for d in databases if d['name'] == 'concept-clinic-leads'), None)
    if not database:
        cf('d1', 'create', 'concept-clinic-leads')
        databases = json.loads(cf('d1', 'list', '--json', capture=True))
        database = next(d for d in databases if d['name'] == 'concept-clinic-leads')
    config['d1_databases'] = [{'binding': 'DB', 'database_name': database['name'], 'database_id': database['uuid']}]
    cfg.write_text(json.dumps(config))
    cf('d1', 'execute', 'concept-clinic-leads', '--remote', '--file', 'schema.sql', '--yes')
    token = getpass.getpass('Текущий токен Telegram-бота (ввод скрыт): ').strip()
    if not re.fullmatch(r'\d+:[A-Za-z0-9_-]+', token):
        raise RuntimeError('Неверный формат токена.')
    api = 'https://api.telegram.org/bot' + token
    try:
        me = request(api + '/getMe')
        if not me.get('ok') or me['result']['username'].lower() != 'clinic_zayavkibot':
            raise RuntimeError('Нужен токен @clinic_zayavkibot.')
        groups = {}
        while not groups:
            updates = request(api + '/getUpdates')
            for update in updates.get('result', []):
                chat = (update.get('message') or update.get('my_chat_member') or {}).get('chat', {})
                if chat.get('type') in ('group', 'supergroup'):
                    groups[str(chat['id'])] = chat.get('title', 'Группа')
            if not groups:
                input('Отправьте /start@clinic_zayavkibot в группе заявок, затем нажмите Enter: ')
        entries = list(groups.items())
        for index, (_, title) in enumerate(entries, 1):
            print(str(index) + '. ' + title)
        selected = int(input('Номер группы: ')) - 1 if len(entries) > 1 else 0
        chat_id = entries[selected][0]
        print('Разворачиваю обработчик…')
        deployment = cf('deploy', capture=True)
        urls = re.findall(r'https://[a-zA-Z0-9.-]+\.workers\.dev', deployment)
        if not urls:
            print(deployment)
            raise RuntimeError('Не удалось определить адрес Worker.')
        endpoint = urls[-1]
        cf('secret', 'put', 'TELEGRAM_BOT_TOKEN', data=token + '\n', capture=True)
        cf('secret', 'put', 'TELEGRAM_CHAT_ID', data=chat_id + '\n', capture=True)
    except urllib.error.HTTPError as error:
        raise RuntimeError('Telegram отклонил запрос, код ' + str(error.code)) from None
    finally:
        token = ''
    print('Проверяю настоящую доставку тестовой заявки в Telegram…')
    result = request(endpoint + '/api/leads', {
        'id': str(uuid.uuid4()), 'receipt': secrets.token_hex(32),
        'name': 'Тест подключения', 'phone': '70000000000', 'consent': True,
        'answers': ['Тестовая заявка — не клиент'] * 8}, origin=True)
    if not result.get('ok'):
        raise RuntimeError('Доставка не подтверждена. Сайт пока не переключён.')
    path = 'repos/' + REPO + '/contents/backend-config.js'
    current = json.loads(run([GH, 'api', path], capture=True))
    content = 'window.CONCEPT_API_BASE = ' + json.dumps(endpoint) + ';\n'
    body = {'message': 'Enable Telegram intake after verified delivery', 'sha': current['sha'],
            'content': base64.b64encode(content.encode()).decode()}
    run([GH, 'api', '--method', 'PUT', path, '--input', '-'], data=json.dumps(body), capture=True)
    Path('/tmp/concept-cloudflare-ready.json').write_text(json.dumps({'endpoint': endpoint, 'telegram_test': True}))
    print('ГОТОВО: тест доставлен в группу. Форма подключена. Дождитесь обновления GitHub Pages и обновите сайт.')

if __name__ == '__main__':
    try:
        main()
    except Exception as error:
        # Avoid printing HTTP request URLs because Telegram URLs contain the secret.
        print('Настройка остановлена:', str(error) if not isinstance(error, urllib.error.URLError) else 'Ошибка соединения с сервисом.')
        sys.exit(1)

from email.parser import BytesParser
from io import BytesIO
import json
import os
import subprocess
import sys
import unittest
from unittest.mock import patch
from urllib.parse import urlencode
from uuid import uuid4

import app


class CatalogTest(unittest.TestCase):
    def test_bestseller_catalog_entries(self):
        products = app.PRODUCTS + app.BESTSELLER_PRODUCTS
        paths = [product[5] for product in products]
        self.assertEqual(len(paths), len(set(paths)))
        self.assertTrue(all(product[0] in app.CATEGORIES and 0 < product[1] < 199000 for product in products))

    def test_requires_database_url(self):
        env = {key: value for key, value in os.environ.items() if key != 'DATABASE_URL'}
        result = subprocess.run([sys.executable, str(app.ROOT / 'app.py')],
                                env=env, text=True, capture_output=True, timeout=5)
        self.assertEqual(result.returncode, 2)
        self.assertIn('DATABASE_URL', result.stderr)

    @unittest.skipUnless(os.environ.get('TEST_DATABASE_URL'), 'Cần TEST_DATABASE_URL để kiểm thử Postgres.')
    def test_catalog_workflow(self):
        from psycopg import connect, sql
        from psycopg.rows import dict_row

        url = os.environ['TEST_DATABASE_URL']
        schema = 'catalog_test_' + uuid4().hex
        identifier = sql.Identifier(schema)
        with connect(url, autocommit=True) as control:
            control.execute(sql.SQL('CREATE SCHEMA {}').format(identifier))
            try:
                def test_database():
                    db = connect(url, row_factory=dict_row, prepare_threshold=None)
                    db.execute(sql.SQL('SET search_path TO {}').format(identifier))
                    return db

                with patch.multiple(app, database=test_database, PASSWORD='test-pass'):
                    app.initialize()
                    self.check_workflow()
                    app.initialize()
                    with test_database() as db:
                        self.assertEqual(len(app.catalog_data(db)['products']), 23)
            finally:
                control.execute(sql.SQL('DROP SCHEMA {} CASCADE').format(identifier))

    def check_workflow(self):
        def request(path, method='GET', form=None, authorized=False):
            body = urlencode(form, doseq=True).encode() if form is not None else b''
            headers = f'Content-Length: {len(body)}\r\n'
            if authorized:
                headers += 'Authorization: Basic YWRtaW46dGVzdC1wYXNz\r\n'

            class TestHandler(app.Handler):
                def setup(self):
                    self.rfile = BytesIO(f'{method} {path} HTTP/1.0\r\n{headers}\r\n'.encode() + body)
                    self.wfile = BytesIO()

                def finish(self):
                    pass

                def log_message(self, *args):
                    pass

            handler = TestHandler(None, ('127.0.0.1', 0), None)
            status, response = handler.wfile.getvalue().split(b'\r\n', 1)
            headers, payload = response.split(b'\r\n\r\n', 1)
            return int(status.split()[1]), BytesParser().parsebytes(headers)['Location'], payload.decode()

        family = 'gia-dinh-tiet-kiem'
        name = app.PRODUCTS[0][2]

        def catalog():
            status, _, body = request('/api/catalog')
            self.assertEqual(status, 200)
            return json.loads(body)

        public = catalog()
        self.assertEqual(len(public['products']), 23)
        self.assertEqual(len(public['categories']), 17)
        self.assertEqual([item['slug'] for item in public['collections']], [family])
        self.assertEqual(request('/bo-suu-tap/goc-bep-gon-duoi-100k?budget=9000')[:2],
                         (302, f'/bo-suu-tap/{family}?budget=9000'))
        self.assertNotIn('link', public['products'][0])
        self.assertNotIn('note', public['products'][0])
        self.assertTrue(all(product['collections'] == [family] for product in public['products']))
        self.assertTrue(any(product['price'] < 9000 for product in public['products']))
        for item in public['collections']:
            self.assertTrue((app.ROOT / item['image'].lstrip('/')).is_file())
        self.assertEqual(request('/go/1')[:2], (302, 'https://shopee.vn/product/987373161/42662250602'))
        self.assertEqual(request('/api/admin')[0], 401)
        admin = json.loads(request('/api/admin', authorized=True)[2])

        form = {'id': '1', 'csrf': admin['csrf'], 'name': name, 'image': '',
                'price': '42000', 'description': 'Xoay vòi', 'note': 'Kiểm tra ren',
                'link': 'https://s.shopee.vn/demo', 'category': 'Nhà Cửa & Đời Sống',
                'visible': 'on', 'sample': 'on'}
        self.assertEqual(request('/api/admin', 'POST', dict(form, csrf='bad'), True)[0], 403)
        self.assertEqual(request('/api/admin', 'POST', form, True)[0], 200)
        product = catalog()['products'][0]
        self.assertEqual(product['price'], 42000)
        self.assertEqual(product['collections'], [family])
        self.assertEqual(request('/go/1')[:2], (302, form['link']))
        self.assertEqual(json.loads(request('/api/admin', authorized=True)[2])['products'][0]['clicks'], 2)
        del form['visible']
        self.assertEqual(request('/api/admin', 'POST', form, True)[0], 200)
        self.assertNotIn(name, [product['name'] for product in catalog()['products']])
        self.assertEqual(request('/go/1')[0], 404)
        form['visible'] = 'on'
        self.assertEqual(request('/api/admin', 'POST', form, True)[0], 200)
        delete = {'id': '1', 'csrf': admin['csrf'], 'action': 'delete'}
        self.assertEqual(request('/api/admin', 'POST', delete)[0], 401)
        self.assertEqual(request('/api/admin', 'POST', dict(delete, csrf='bad'), True)[0], 403)
        self.assertEqual(request('/api/admin', 'POST', delete, True)[0], 200)
        self.assertNotIn(1, [product['id'] for product in catalog()['products']])
        private = json.loads(request('/api/admin', authorized=True)[2])
        self.assertNotIn(1, [product['id'] for product in private['products']])
        self.assertEqual(request('/go/1')[0], 404)
        self.assertEqual(request('/api/admin', 'POST', form, True)[0], 404)
        self.assertEqual(request('/api/admin', 'POST', delete, True)[0], 404)
        form.update(id='', name='Sản phẩm mới', note='', visible='on')
        self.assertEqual(request('/api/admin', 'POST', form, True)[0], 200)
        self.assertIn('Sản phẩm mới', [product['name'] for product in catalog()['products']])



if __name__ == '__main__':
    unittest.main()

import { Hono } from 'hono';
import { rbacGuard } from '../../middlewares/rbac';

export const themesRouter = new Hono();

themesRouter.get('/', rbacGuard(['themes.read']), (c) => {
  return c.json({ message: 'List themes' });
});

themesRouter.get('/:id', rbacGuard(['themes.read']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Get themes ' + id });
});

themesRouter.post('/', rbacGuard(['themes.create']), (c) => {
  return c.json({ message: 'Create themes' });
});

themesRouter.put('/:id', rbacGuard(['themes.update']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Update themes ' + id });
});

themesRouter.delete('/:id', rbacGuard(['themes.delete']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Delete themes ' + id });
});

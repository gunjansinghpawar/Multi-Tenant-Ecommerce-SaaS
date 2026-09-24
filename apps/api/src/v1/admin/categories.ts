import { Hono } from 'hono';
import { rbacGuard } from '../../middlewares/rbac';

export const categoriesRouter = new Hono();

categoriesRouter.get('/', rbacGuard(['categories.read']), (c) => {
  return c.json({ message: 'List categories' });
});

categoriesRouter.get('/:id', rbacGuard(['categories.read']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Get categories ' + id });
});

categoriesRouter.post('/', rbacGuard(['categories.create']), (c) => {
  return c.json({ message: 'Create categories' });
});

categoriesRouter.put('/:id', rbacGuard(['categories.update']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Update categories ' + id });
});

categoriesRouter.delete('/:id', rbacGuard(['categories.delete']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Delete categories ' + id });
});

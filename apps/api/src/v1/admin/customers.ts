import { Hono } from 'hono';
import { rbacGuard } from '../../middlewares/rbac';

export const customersRouter = new Hono();

customersRouter.get('/', rbacGuard(['customers.read']), (c) => {
  return c.json({ message: 'List customers' });
});

customersRouter.get('/:id', rbacGuard(['customers.read']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Get customers ' + id });
});

customersRouter.post('/', rbacGuard(['customers.create']), (c) => {
  return c.json({ message: 'Create customers' });
});

customersRouter.put('/:id', rbacGuard(['customers.update']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Update customers ' + id });
});

customersRouter.delete('/:id', rbacGuard(['customers.delete']), (c) => {
  const id = c.req.param('id');
  return c.json({ message: 'Delete customers ' + id });
});

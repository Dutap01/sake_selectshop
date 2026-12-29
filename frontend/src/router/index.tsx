import { createBrowserRouter } from 'react-router'
import { customerRoutes } from './routes/customer'
import { adminRoutes } from './routes/admin'

export const router = createBrowserRouter([...customerRoutes, ...adminRoutes])

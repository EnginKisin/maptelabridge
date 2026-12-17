import { newMapping, sampleWorkspace } from '../../src/models/workspace'
import type { Workspace } from '../../src/models/workspace'

export function mappedWorkspace(): Workspace {
  return {
    ...sampleWorkspace(),
    mappings: [
      { ...newMapping(), source: 'orderId', target: 'Order.OrderNumber', rule: 'Rename', required: true, description: 'Unique order reference from the source system.' },
      { ...newMapping(), source: 'customerId', target: 'Order.CustomerCode', rule: 'Rename', required: true, description: 'CustomerCode is required in the target system.' },
      { ...newMapping(), source: 'amount', target: 'Order.Amount', rule: 'Transform', required: true, defaultValue: '0.00', description: 'Send the amount with two decimal places.' },
    ],
  }
}

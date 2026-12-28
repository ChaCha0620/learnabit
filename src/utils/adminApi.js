import { useCloudCommunity } from '../stores/communityCloud.js'
import { api } from './api.js'

const list = (path) => (params) => api(`/admin/${path}?${new URLSearchParams(Object.entries(params).filter(([, value]) => value))}`)

/** 管理後台的資料：真的後端（示範後台用的是 adminDemo.js） */
export const adminApi = {
  overview: () => api('/admin/overview'),
  posts: list('posts'),
  members: list('members'),
  member: async (id) => (await api(`/admin/members/${id}`)).member,
  change: async (id, patch) => (await api(`/admin/members/${id}`, { method: 'PATCH', body: patch })).member,
  /* 走討論區同一條路，課程頁上的內容會跟著更新 */
  remove: ({ kind, courseId, id }) => useCloudCommunity().remove(kind, courseId, id),
  restore: ({ kind, courseId, id }) => useCloudCommunity().restore(kind, courseId, id)
}

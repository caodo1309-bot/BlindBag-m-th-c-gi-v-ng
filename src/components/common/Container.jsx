/** Dải full-width với lề an toàn, nội dung tối đa 1240px. */
export default function Container({ as: Tag = 'div', className = '', innerClassName = '', children, ...rest }) {
  return (
    <Tag className={`band ${className}`} {...rest}>
      <div className={`container-app ${innerClassName}`}>{children}</div>
    </Tag>
  );
}

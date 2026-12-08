<?php

declare(strict_types=1);

namespace OCA\RtfctBrand\Controller;

use OCA\Libresign\Db\FileMapper;
use OCA\Libresign\Db\SignRequestMapper;
use OCP\AppFramework\Http;
use OCP\AppFramework\Http\Attribute\NoAdminRequired;
use OCP\AppFramework\Http\DataResponse;
use OCP\AppFramework\OCSController;
use OCP\IRequest;
use OCP\IUserSession;

/**
 * LibreSign 14 only returns a signer's sign request uuid to that signer. Connect
 * requests signatures as the document owner and needs the uuid to build the
 * signing link, so the owner may read the sign request uuids of its own files.
 */
class SignRequestController extends OCSController {
	public function __construct(
		string $appName,
		IRequest $request,
		private IUserSession $userSession,
		private FileMapper $fileMapper,
		private SignRequestMapper $signRequestMapper,
	) {
		parent::__construct($appName, $request);
	}

	#[NoAdminRequired]
	public function show(string $fileUuid): DataResponse {
		$user = $this->userSession->getUser();
		try {
			$file = $this->fileMapper->getByUuid($fileUuid);
		} catch (\Throwable) {
			return new DataResponse(['message' => 'not_found'], Http::STATUS_NOT_FOUND);
		}
		if ($user === null || $file->getUserId() !== $user->getUID()) {
			return new DataResponse(['message' => 'not_found'], Http::STATUS_NOT_FOUND);
		}
		$signers = array_map(static fn ($sr) => [
			'signRequestId' => $sr->getId(),
			'sign_request_uuid' => $sr->getUuid(),
		], $this->signRequestMapper->getByFileId($file->getId()));
		return new DataResponse(['signers' => $signers]);
	}
}
